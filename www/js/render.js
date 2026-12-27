'use strict';
/* Отрисовка: статика карты кэшируется кусками, рисуется только видимое, эффекты берутся из пулов. */
const cv=document.getElementById('cv'), ctx=cv.getContext('2d',{alpha:false});
const mini=document.getElementById('mini'), mctx=mini.getContext('2d');
const cam={x:10,y:54,z:28,w:1,h:1,dpr:1};
const CH=16;
const R={chunks:new Map(),terr:document.createElement('canvas'),quality:2,fx:null,feet:null,flakes:[],t:0};
function pool(n){const items=Array.from({length:n},()=>({t:0,m:1,k:'',x:0,y:0,x2:0,y2:0,r:0}));let i=0;
  return {items,get(){const p=items[i];i=(i+1)%n;return p;},clear(){for(const p of items)p.t=0;}};}
R.fx=pool(BALANCE_CONFIG.limits.effects); R.feet=pool(BALANCE_CONFIG.limits.footprints);
const shellsFx=pool(BALANCE_CONFIG.limits.projectiles);
for(let i=0;i<BALANCE_CONFIG.limits.snowflakes;i++)R.flakes.push({x:Math.random(),y:Math.random(),s:1+Math.random()*2,v:.03+Math.random()*.05});

EV.fx=(k,x,y,r,x2,y2)=>{if(!onScreen(x,y,6))return;const p=R.fx.get();p.k=k;p.x=x;p.y=y;p.r=r;p.x2=x2;p.y2=y2;p.t=p.m=k==='boom'?.45:.12;};
EV.shell=(x,y,x2,y2)=>{const p=shellsFx.get();p.x=x;p.y=y;p.x2=x2;p.y2=y2;p.t=p.m=.6;};
EV.territory=()=>paintTerritory();

function onScreen(x,y,pad=2){return Math.abs(x-cam.x)<cam.w/cam.z/2+pad&&Math.abs(y-cam.y)<cam.h/cam.z/2+pad;}
function minZoom(){return Math.max(cam.w/MW,cam.h/MH);}
function clampCam(){
  cam.z=Math.max(Math.min(minZoom(),14),Math.min(64,cam.z));
  const hw=cam.w/cam.z/2,hh=cam.h/cam.z/2;
  cam.x=hw*2>=MW?MW/2:Math.max(hw,Math.min(MW-hw,cam.x));
  cam.y=hh*2>=MH?MH/2:Math.max(hh,Math.min(MH-hh,cam.y));
}
const toWorld=(sx,sy)=>{const r=cv.getBoundingClientRect();return [cam.x+(sx-r.left-cam.w/2)/cam.z,cam.y+(sy-r.top-cam.h/2)/cam.z];};
const toScreen=(x,y)=>{const r=cv.getBoundingClientRect();return [r.left+cam.w/2+(x-cam.x)*cam.z,r.top+cam.h/2+(y-cam.y)*cam.z];};
function resize(){
  const el=cv.parentNode;cam.w=Math.max(1,el.clientWidth);cam.h=Math.max(1,el.clientHeight);
  cam.dpr=Math.min(window.devicePixelRatio||1,R.quality>1?2:1.25);
  cv.width=Math.round(cam.w*cam.dpr);cv.height=Math.round(cam.h*cam.dpr);
  if(G)clampCam();
}

/* ---------- статика ---------- */
const BASE_COL=['#dfe7ec','#b9c3c9','#9cc3da','#2c4f6e','#66737f','#cdd9de','#e9eff3','#8a6f55'];
function hash(x,y){return ((x*73856093)^(y*19349663))>>>0;}
function resetWorld(){R.chunks.clear();R.fx.clear();R.feet.clear();shellsFx.clear();paintTerritory();paintMiniBase();}
function chunk(cx,cy){
  const key=cy*100+cx; let c=R.chunks.get(key); if(c)return c;
  c=document.createElement('canvas');c.width=c.height=CH*TILE;const g=c.getContext('2d');
  const tile=(x,y)=>inMap(x,y)?MAP.tiles[idx(x,y)]:T.SNOW;
  for(let j=0;j<CH;j++)for(let i=0;i<CH;i++){
    const x=cx*CH+i,y=cy*CH+j,t=tile(x,y),px=i*TILE,py=j*TILE,h=hash(x,y);
    g.fillStyle=BASE_COL[t===T.FOREST?T.SNOW:t===T.DRIFT?T.SNOW:t];g.fillRect(px,py,TILE,TILE);
    if(t===T.SNOW){g.fillStyle=h%3?'#eef3f622':'#8fa6b522';g.fillRect(px+h%20,py+(h>>5)%22,9,4);}
    if(t===T.ROAD){g.fillStyle='#8d9aa355';g.fillRect(px,py+9,TILE,3);g.fillRect(px,py+21,TILE,3);}
    if(t===T.ICE){g.strokeStyle='#e8f6ff99';g.lineWidth=1;g.beginPath();g.moveTo(px+h%30,py+(h>>3)%30);g.lineTo(px+(h>>7)%30,py+(h>>11)%30);g.stroke();}
    if(t===T.WATER){g.strokeStyle='#5c85a866';g.beginPath();g.moveTo(px+4,py+8+h%16);g.quadraticCurveTo(px+12,py+4+h%16,px+20,py+8+h%16);g.stroke();
      if(h%11===0){g.fillStyle='#d6e8f1';g.beginPath();g.ellipse(px+16,py+16,7,4,h%3,0,7);g.fill();}}
    if(t===T.DRIFT){g.fillStyle='#ffffff';g.beginPath();g.ellipse(px+16,py+20,17,9,0,Math.PI,0);g.fill();g.fillStyle='#8ea4b566';g.fillRect(px+2,py+20,28,3);}
    if(t===T.ROCK){g.fillStyle='#4f5a65';g.beginPath();g.moveTo(px+1,py+30);g.lineTo(px+10+h%8,py+2);g.lineTo(px+31,py+28);g.fill();
      g.fillStyle='#e9f0f4';g.beginPath();g.moveTo(px+10+h%8,py+2);g.lineTo(px+7+h%8,py+12);g.lineTo(px+16+h%8,py+11);g.fill();}
    if(t===T.BRIDGE){g.fillStyle='#6d5642';for(let k=3;k<TILE;k+=8)g.fillRect(px,py+k,TILE,2);g.fillStyle='#e9f0f488';g.fillRect(px,py,TILE,3);}
    /* кромка льда и снега у воды */
    if(t===T.WATER){g.fillStyle='#e4eef4';if(tile(x,y-1)!==T.WATER&&tile(x,y-1)!==T.BRIDGE)g.fillRect(px,py,TILE,3);if(tile(x-1,y)!==T.WATER&&tile(x-1,y)!==T.BRIDGE)g.fillRect(px,py,3,TILE);}
  }
  /* ели рисуются поверх, с запасом за край куска */
  for(let j=-1;j<=CH;j++)for(let i=-1;i<=CH;i++){
    const x=cx*CH+i,y=cy*CH+j;if(!inMap(x,y)||tile(x,y)!==T.FOREST)continue;
    const h=hash(x,y),px=i*TILE+16+(h%9-4),py=j*TILE+16+((h>>4)%9-4);
    g.fillStyle='#00000022';g.beginPath();g.ellipse(px+5,py+12,13,6,0,0,7);g.fill();
    for(let k=0;k<3;k++){const w=15-k*3,top=py-8-k*7;g.fillStyle=['#2f4a44','#38564e','#43645a'][k];g.beginPath();g.moveTo(px-w,top+15);g.lineTo(px,top);g.lineTo(px+w,top+15);g.fill();
      g.fillStyle='#e8f1f5';g.beginPath();g.moveTo(px-w*.45,top+6);g.lineTo(px,top);g.lineTo(px+w*.45,top+6);g.fill();}
  }
  R.chunks.set(key,c);return c;
}
const sideColor=s=>s<0?'#8b979f':C.factions[G.sides[s].faction].color;
function paintTerritory(){
  if(!G||!MAP)return;const S=4,c=R.terr;c.width=MW*S;c.height=MH*S;const g=c.getContext('2d');
  for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){
    const s=sectorOwner(x,y),i=MAP.sector[idx(x,y)];
    if(s>=0){g.globalAlpha=.17;g.fillStyle=sideColor(s);g.fillRect(x*S,y*S,S,S);}
    g.globalAlpha=s>=0?.85:.35;g.fillStyle=s>=0?sideColor(s):'#43535f';
    if(x+1<MW&&MAP.sector[idx(x+1,y)]!==i)g.fillRect(x*S+S-1,y*S,1,S);
    if(y+1<MH&&MAP.sector[idx(x,y+1)]!==i)g.fillRect(x*S,y*S+S-1,S,1);
  }
  g.globalAlpha=1;
}
const miniBase=document.createElement('canvas');
function paintMiniBase(){miniBase.width=MW;miniBase.height=MH;const g=miniBase.getContext('2d');
  for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){const t=MAP.tiles[idx(x,y)];g.fillStyle=t===T.FOREST?'#6d8a85':BASE_COL[t];g.fillRect(x,y,1,1);}}
function drawMini(){
  const k=mini.width/MW;mctx.drawImage(miniBase,0,0,mini.width,mini.height);mctx.drawImage(R.terr,0,0,mini.width,mini.height);
  const dot=(x,y,r,c)=>{mctx.fillStyle=c;mctx.fillRect(x*k-r/2,y*k-r/2,r,r);};
  for(const o of G.outposts){dot(o.x,o.y,8,'#16212c');dot(o.x,o.y,6,sideColor(o.owner));}
  for(const b of G.bases){dot(b.x,b.y,12,'#16212c');dot(b.x,b.y,9,sideColor(b.side));}
  for(const u of G.units)dot(u.x,u.y,3,u.side?sideColor(1):'#12305a');
  mctx.strokeStyle='#16212c';mctx.lineWidth=1.5;mctx.strokeRect((cam.x-cam.w/cam.z/2)*k,(cam.y-cam.h/cam.z/2)*k,cam.w/cam.z*k,cam.h/cam.z*k);
}

/* ---------- объекты (координаты в тайлах) ---------- */
const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
const circle=(x,y,r,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();};
const tri=(a,b,c,d,e,f,col)=>{ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.lineTo(e,f);ctx.fill();};
const seg=(x,y,x2,y2,c,w)=>{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();};
function bar(x,y,w,k,c){rect(x-w/2,y,w,.1,'#152029');rect(x-w/2,y,w*Math.max(0,Math.min(1,k)),.1,c);}
function text(str,x,y,size,color='#f2f7fa'){ctx.font=`600 ${size}px system-ui,sans-serif`;ctx.textAlign='center';ctx.lineWidth=size*.28;ctx.strokeStyle='#152029cc';ctx.strokeText(str,x,y);ctx.fillStyle=color;ctx.fillText(str,x,y);}
function flag(x,y,side){
  seg(x,y,x,y-1.5,'#2a333b',.08);
  if(side<0){tri(x,y-1.5,x+.8,y-1.25,x,y-1,'#8b979f');return;}
  const f=C.factions[G.sides[side].faction],wv=Math.sin(R.t*3+x)*.08;
  rect(x,y-1.5,.85,.27,f.flag[0]);rect(x,y-1.23+wv*.2,.85,.27,f.flag[1]);rect(x,y-1.5,.2,.54,f.color);
}
function drawUnit(u,alpha){
  const x=u.px+(u.x-u.px)*alpha,y=u.py+(u.y-u.py)*alpha;
  if(!onScreen(x,y))return;
  const b=C.units[u.role],col=sideColor(u.side),ring=u.side?'#c9463d':'#2d7be0';
  if(cam.z<15){circle(x,y,b.type==='inf'?.3:.55,ring);if(sel.units.has(u.id))circle(x,y,.2,'#fff');return;}
  if(sel.units.has(u.id)){ctx.strokeStyle='#ffd978';ctx.lineWidth=.1;ctx.beginPath();ctx.arc(x,y,b.type==='inf'?.55:.95,0,7);ctx.stroke();}
  ctx.save();ctx.translate(x,y);
  if(R.quality>0){ctx.fillStyle='#1b2b3a33';ctx.beginPath();ctx.ellipse(b.type==='air'?.9:.1,b.type==='air'?1.2:.22,b.type==='inf'?.32:.75,b.type==='inf'?.16:.35,0,0,7);ctx.fill();}
  ctx.strokeStyle=ring;ctx.lineWidth=.07;ctx.beginPath();ctx.ellipse(0,.18,b.type==='inf'?.36:.8,b.type==='inf'?.2:.4,0,0,7);ctx.stroke();
  ctx.rotate(u.a);
  if(b.type==='inf'){
    if(u.role==='ski'){seg(-.55,-.2,.55,-.2,'#6d4f38',.07);seg(-.55,.2,.55,.2,'#6d4f38',.07);}
    circle(0,0,.28,'#f1f5f7');rect(-.14,-.3,.22,.12,col);circle(.04,0,.15,col);
    if(u.role==='mg'){seg(.05,.14,.62,.14,'#1d252c',.13);seg(.5,.05,.5,.28,'#1d252c',.06);}
    else if(u.role==='at'){seg(-.3,.17,.65,.17,'#3a4a3c',.17);}
    else if(u.role==='spec'){if(C.factions[G.sides[u.side].faction].special){circle(-.25,0,.15,'#7a4632');seg(.05,.18,.55,.18,'#5a3a2a',.12);}else{circle(.35,.18,.14,'#27323a');seg(.3,.18,.6,.18,'#27323a',.15);}}
    else seg(.05,.14,.56,.14,'#2b333a',.07);
  } else if(b.type==='air'){
    tri(.85,0,-.6,-.16,-.6,.16,'#dbe4e9');tri(.3,0,-.15,-1.05,-.15,1.05,col);tri(-.45,0,-.75,-.4,-.75,.4,col);circle(.2,0,.13,'#2b3a47');
  } else {
    const k=u.role==='heavy'?1.3:u.role==='apc'?.85:1;ctx.scale(k,k);
    if(u.role==='apc'&&u.role){seg(-.8,-.45,.75,-.45,'#46586a',.13);seg(-.8,.45,.75,.45,'#46586a',.13);rect(-.6,-.32,1.2,.64,'#e6edf1');rect(-.6,-.32,.22,.64,col);tri(.6,-.32,.95,0,.6,.32,'#e6edf1');rect(.05,-.1,.6,.09,'#27323a');}
    else{rect(-.75,-.52,1.5,.26,'#2b333b');rect(-.75,.26,1.5,.26,'#2b333b');rect(-.68,-.36,1.34,.72,'#dfe7ec');rect(-.68,-.36,.28,.72,col);rect(.3,-.36,.14,.3,col);
      circle(-.02,0,.3,'#c3ced5');rect(.2,-.07,u.role==='heavy'?.95:.8,.14,'#2b333b');circle(-.1,0,.11,col);}
  }
  ctx.restore();
  if(u.hp<u.max)bar(x,y-(b.type==='inf'?.65:1),b.type==='inf'?.8:1.4,u.hp/u.max,u.side?'#e07a70':'#79c58b');
}
function drawBuilding(b){
  const d=C.buildings[b.type],n=d.size;if(!onScreen(b.x,b.y,3))return;
  const x=b.tx+.08,y=b.ty+.08,s=n-.16,col=sideColor(b.side);
  ctx.globalAlpha=b.build>0?.55:1;
  rect(x+.1,y+.15,s,s,'#1b2b3a33');
  if(b.ruined){rect(x,y,s,s,'#68737c');for(let i=0;i<4;i++)rect(x+((i*37)%9)/10*s,y+((i*53)%7)/9*s,s*.3,s*.18,'#3d474f');}
  else if(d.tower){
    circle(b.x,b.y,.48,'#dbe7ee');circle(b.x,b.y,.36,'#93a9b8');
    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.a||0);
    if(b.type==='tmg'){rect(0,-.14,.6,.07,'#1d262e');rect(0,.07,.6,.07,'#1d262e');}
    else if(b.type==='tat'){rect(-.1,-.07,.85,.14,'#1d262e');rect(.05,-.28,.1,.56,col);}
    else if(b.type==='tart'){rect(-.15,-.13,.75,.26,'#1d262e');seg(-.1,0,-.55,-.3,'#4a545c',.09);seg(-.1,0,-.55,.3,'#4a545c',.09);}
    else{rect(0,-.13,.65,.06,'#1d262e');rect(0,.07,.65,.06,'#1d262e');seg(-.4,-.4,.4,.4,'#4a545c',.07);}
    circle(0,0,.19,col);ctx.restore();
    for(let i=0;i<4;i++)tri(b.x-.3+i*.18,b.y+.38,b.x-.24+i*.18,b.y+.38,b.x-.27+i*.18,b.y+.55,'#e8f6ff');
  } else {
    rect(x,y+.5,s,s-.5,'#7f8d98');rect(x+.12,y+.7,s-.24,s-.82,'#9daab3');
    tri(x-.05,y+.65,b.x,y-.15,x+s+.05,y+.65,col);tri(x+.15,y+.45,b.x,y-.15,x+s-.15,y+.45,'#eef4f7');
    for(let i=0;i<6;i++)tri(x+.15+i*s/6,y+.66,x+.27+i*s/6,y+.66,x+.21+i*s/6,y+.86+(i%2)*.1,'#e8f6ff');
    ctx.fillStyle='#17222c';
    const glyph={barracks:'⛺',factory:'⚙',house:'⌂',hospital:'✚',warehouse:'▦',port:'⚓'}[b.type];
    text(glyph,b.x,b.ty+1.65,.75,b.type==='hospital'?'#a9e0b0':'#fff');
    if(b.type==='factory'){rect(x+s-.45,y-.25,.28,.7,'#54616c');if(R.quality>1&&b.build<=0)for(let i=0;i<3;i++){const t=(R.t*.5+i/3)%1;circle(x+s-.3+t*.5,y-.3-t*1.1,.13+t*.22,`rgba(230,238,244,${.5*(1-t)})`);}}
  }
  ctx.globalAlpha=1;
  const st=bldStats(b);
  if(b.build>0)bar(b.x,b.ty-.2,s,1-b.build/d.build,'#8fc4ee');
  else if(!b.ruined&&b.hp<st.hp-1)bar(b.x,b.ty-.2,s,b.hp/st.hp,b.side?'#e07a70':'#79c58b');
  if(b.lv>1&&cam.z>=18)text(''+b.lv,b.tx+n-.25,b.ty+n-.1,.45);
}
function drawOutpost(o){
  if(!onScreen(o.x,o.y,6))return;
  ctx.strokeStyle=sideColor(o.owner);ctx.globalAlpha=.6;ctx.lineWidth=.1;ctx.setLineDash([.4,.3]);ctx.beginPath();ctx.arc(o.x,o.y,C.capture.radius,0,7);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;
  circle(o.x,o.y,1.05,'#c9dbe6');circle(o.x,o.y,.8,'#8fa3b2');
  for(let i=0;i<7;i++){const a=i*.9;circle(o.x+Math.cos(a)*1.05,o.y+Math.sin(a)*.85,.24,'#f4f8fa');}
  if(o.owner>=0&&o.hp<=0)text('✖',o.x,o.y+.3,.9,'#f2b5ae');
  flag(o.x,o.y+.2,o.owner);
  if(o.owner>=0&&o.hp>0&&o.hp<fortHp(o))bar(o.x,o.y+1.2,2,o.hp/fortHp(o),'#e0c97a');
  if(o.cap>0){ctx.strokeStyle=sideColor(o.capSide);ctx.lineWidth=.28;ctx.beginPath();ctx.arc(o.x,o.y,1.45,-1.57,-1.57+6.283*o.cap/C.capture.time);ctx.stroke();}
  if(cam.z>=13)text(o.name+(o.lv>1?' · '+o.lv:''),o.x,o.y+2,Math.max(.55,11/cam.z));
}
function drawBase(b){
  if(!onScreen(b.x,b.y,5))return;const col=sideColor(b.side);
  rect(b.x-1.5,b.y-1,3.2,2.4,'#1b2b3a44');rect(b.x-1.6,b.y-1.1,3.2,2.3,'#6e7d89');rect(b.x-1.35,b.y-.85,2.7,1.8,'#96a5af');
  for(const dx of [-1.6,.9]){rect(b.x+dx,b.y-1.7,.7,1,'#5c6b77');tri(b.x+dx-.12,b.y-1.7,b.x+dx+.35,b.y-2.3,b.x+dx+.82,b.y-1.7,'#eef4f7');}
  tri(b.x-1,b.y-.6,b.x,b.y-1.6,b.x+1,b.y-.6,col);rect(b.x-.3,b.y+.3,.6,.9,'#2a343d');
  flag(b.x+.3,b.y-.6,b.side);
  bar(b.x,b.y+1.45,3,b.hp/b.max,b.side?'#e07a70':'#79c58b');
  if(shielded(b)){ctx.strokeStyle='#bfe6ffaa';ctx.lineWidth=.12;ctx.beginPath();ctx.arc(b.x,b.y,2.6+Math.sin(R.t*2)*.08,0,7);ctx.stroke();}
  text(b.side?'База противника':'Ваш штаб',b.x,b.y+2.2,Math.max(.6,12/cam.z));
}
function drawNode(n){
  if(!onScreen(n.x,n.y))return;const x=n.x+.5,y=n.y+.5;
  circle(x,y,.55,'#33424f99');
  if(n.kind==='ore')for(const [a,b] of [[-.2,.1],[.2,.15],[0,-.18]])circle(x+a,y+b,.2,'#b9a486');
  else if(n.kind==='wood')for(let i=-1;i<=1;i++){rect(x-.38,y+i*.2-.08,.76,.16,'#8a6648');circle(x+.38,y+i*.2,.08,'#d3b48d');}
  else{rect(x-.22,y-.32,.44,.64,'#596a52');rect(x-.22,y-.1,.44,.08,'#2f3b2c');}
}

/* ---------- кадр ---------- */
function draw(dt,alpha){
  R.t+=dt;
  const d=cam.dpr;ctx.setTransform(d,0,0,d,0,0);ctx.fillStyle='#14202c';ctx.fillRect(0,0,cam.w,cam.h);
  if(!G)return;
  const k=cam.z*d;ctx.setTransform(k,0,0,k,cv.width/2-cam.x*k,cv.height/2-cam.y*k);
  const x0=Math.max(0,((cam.x-cam.w/cam.z/2)/CH)|0),x1=Math.min(Math.ceil(MW/CH)-1,((cam.x+cam.w/cam.z/2)/CH)|0);
  const y0=Math.max(0,((cam.y-cam.h/cam.z/2)/CH)|0),y1=Math.min(Math.ceil(MH/CH)-1,((cam.y+cam.h/cam.z/2)/CH)|0);
  for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++)ctx.drawImage(chunk(cx,cy),cx*CH,cy*CH,CH+.02,CH+.02);
  ctx.drawImage(R.terr,0,0,MW,MH);
  if(R.quality>1){
    for(const p of R.feet.items)if(p.t>0){p.t-=dt;ctx.globalAlpha=Math.min(.35,p.t/10);circle(p.x,p.y,.09,'#5e7486');}
    ctx.globalAlpha=1;
    for(const u of G.units)if(C.units[u.role].type!=='air'&&(u.x!==u.px||u.y!==u.py)&&Math.random()<dt*3&&onScreen(u.x,u.y)){const p=R.feet.get();p.x=u.x+(Math.random()-.5)*.3;p.y=u.y+.2;p.t=6;}
  }
  G.nodes.forEach(drawNode);G.outposts.forEach(drawOutpost);G.bases.forEach(drawBase);G.blds.forEach(drawBuilding);
  for(const u of G.units){
    drawUnit(u,alpha);
    if(R.quality>1&&cam.z>=24&&C.units[u.role].type==='inf'){const t=(R.t*.45+u.id*.137)%1;if(t<.4&&u.x===u.px&&onScreen(u.x,u.y))circle(u.x+Math.cos(u.a)*(.35+t*.6),u.y-.15-t*.4,.08+t*.25,`rgba(255,255,255,${.55*(1-t/.4)})`);}
  }
  for(const p of shellsFx.items)if(p.t>0){p.t-=dt*speedNow();const q=1-p.t/p.m,x=p.x+(p.x2-p.x)*q,y=p.y+(p.y2-p.y)*q-Math.sin(q*3.14)*2;circle(x,y,.13,'#26313a');}
  for(const p of R.fx.items)if(p.t>0){
    p.t-=dt;const q=Math.max(0,p.t/p.m);
    if(p.k==='shot'){ctx.globalAlpha=q;seg(p.x,p.y,p.x2,p.y2,'#ffd978',.07);circle(p.x2,p.y2,.14,'#fff3c4');}
    else if(p.k==='flame'){ctx.globalAlpha=q*.85;seg(p.x,p.y,p.x2,p.y2,'#f08a3c',.35);circle(p.x2,p.y2,.45,'#ffb35c');}
    else if(p.k==='hit'){ctx.globalAlpha=q*.5;circle(p.x,p.y,p.r,'#f4f8fa');}
    else{ctx.globalAlpha=q;circle(p.x,p.y,(p.r||1)*(1.2-q*.6),'#f2b56b');circle(p.x,p.y,(p.r||1)*(1.5-q),'#e9f1f6aa');}
    ctx.globalAlpha=1;
  }
  for(const s of sel.objects()){ctx.strokeStyle='#ffd978';ctx.lineWidth=.12;ctx.strokeRect(s.x-(s.r||1.2),s.y-(s.r||1.2),2*(s.r||1.2),2*(s.r||1.2));
    if(s.range){ctx.strokeStyle='#ffffff99';ctx.lineWidth=.07;ctx.beginPath();ctx.arc(s.x,s.y,s.range,0,7);ctx.stroke();}}
  if(sel.units.size){ctx.strokeStyle='#ffd978aa';ctx.lineWidth=.07;for(const u of G.units)if(sel.units.has(u.id)&&u.tx!==null){ctx.beginPath();ctx.arc(u.tx,u.ty,.18,0,7);ctx.stroke();}}
  if(sel.place&&sel.place.tx!=null){const n=C.buildings[sel.place.type].size,bad=canPlace(0,sel.place.type,sel.place.tx,sel.place.ty);
    rect(sel.place.tx,sel.place.ty,n,n,bad?'#e0605566':'#7fd89366');ctx.strokeStyle=bad?'#e06055':'#7fd893';ctx.lineWidth=.12;ctx.strokeRect(sel.place.tx,sel.place.ty,n,n);
    const def=C.buildings[sel.place.type];if(def.tower){ctx.beginPath();ctx.lineWidth=.06;ctx.arc(sel.place.tx+.5,sel.place.ty+.5,def.range*mod(0,'range'),0,7);ctx.stroke();}}
  const w=G.weather;
  if(w.left>0&&onScreen(w.x,w.y,C.weather.radius)){const g=ctx.createRadialGradient(w.x,w.y,2,w.x,w.y,C.weather.radius);g.addColorStop(0,'#f4f8fbaa');g.addColorStop(1,'#f4f8fb00');ctx.fillStyle=g;ctx.fillRect(w.x-C.weather.radius,w.y-C.weather.radius,C.weather.radius*2,C.weather.radius*2);}
  /* снегопад в координатах экрана */
  ctx.setTransform(d,0,0,d,0,0);
  const storm=w.left>0&&Math.hypot(cam.x-w.x,cam.y-w.y)<C.weather.radius+cam.w/cam.z/2;
  if(R.quality>0){
    const n=Math.round(R.flakes.length*(R.quality>1?storm?1:.5:.25));ctx.fillStyle='#ffffffcc';
    for(let i=0;i<n;i++){const f=R.flakes[i];f.y+=f.v*dt*(storm?3:1);f.x+=(storm?.35:.02)*dt;if(f.y>1)f.y-=1;if(f.x>1)f.x-=1;ctx.fillRect(f.x*cam.w,f.y*cam.h,f.s,f.s);}
  }
  document.getElementById('frost').classList.toggle('storm',storm);
}
