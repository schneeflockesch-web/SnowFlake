'use strict';
/* Экран «Технологии»: панорама и щипок по дереву, карточка узла, обзор, фильтр веток, поиск. */
const TV={cw:172,row:122,w:160,h:88,gap:40,head:56};
const BR=Object.keys(TECH.branches);
const nodeX=n=>BR.indexOf(n.branch)*(TV.cw*2+TV.gap)+n.col*TV.cw;
const nodeY=n=>TV.head+(n.tier-1)*TV.row;
const treeW=()=>BR.length*(TV.cw*2+TV.gap)-TV.gap, treeH=()=>TV.head+Math.max(...Object.values(NODES).map(n=>n.tier))*TV.row;
const tree={open:false,x:0,y:0,z:.7,sel:null,query:'',lite:false,dirty:false,wasPaused:true,sprites:new Map(),armed:0};
const tcv=$('tcv'),tctx=tcv.getContext('2d'),mini=$('tmini'),mctx=mini.getContext('2d');
const techDraw=()=>{if(!tree.open||tree.dirty)return;tree.dirty=true;requestAnimationFrame(drawTree);};

function openTech(id){
  if(!G||G.over)return;
  if(!tree.open){tree.wasPaused=paused;paused=true;}
  tree.open=true;$('tech').style.display='flex';$('tsearch').value=tree.query='';
  tree.sel=id||null;sizeTree();
  if(id)focusNode(id);else if(!tree.seen){tree.seen=true;fitHeight();tree.x=0;}
  renderTechUi();techDraw();
}
function closeTech(){
  if(!tree.open)return;
  tree.open=false;$('tech').style.display='none';paused=tree.wasPaused;tree.sprites.clear();refresh();
}
function sizeTree(){
  const r=tcv.getBoundingClientRect(),k=Math.min(2,devicePixelRatio||1);
  tree.w=r.width||innerWidth;tree.h=r.height||innerHeight;tree.k=tree.lite?1:k;
  tcv.width=tree.w*tree.k;tcv.height=tree.h*tree.k;mini.width=180;mini.height=Math.round(180*treeH()/treeW())+8;
}
function clampTree(){
  tree.z=Math.max(.08,Math.min(1.6,tree.z));
  const pad=60/tree.z,vw=tree.w/tree.z,vh=tree.h/tree.z,W=treeW(),H=treeH();
  tree.x=vw>=W+pad*2?(W-vw)/2:Math.max(-pad,Math.min(W-vw+pad,tree.x));
  tree.y=Math.max(-pad,Math.min(Math.max(-pad,H-vh+pad+180/tree.z),tree.y));
}
function fitHeight(){tree.z=Math.max(.38,Math.min(1,(tree.h-90)/treeH()));tree.y=-10;clampTree();}
function focusNode(id){
  const n=NODES[id];tree.z=Math.max(.8,tree.z);
  tree.x=nodeX(n)+TV.w/2-tree.w/2/tree.z;tree.y=nodeY(n)+TV.h/2-tree.h*.3/tree.z;clampTree();
}
function focusBranch(b){
  if(!b){tree.z=Math.max(.08,Math.min((tree.w-20)/treeW(),(tree.h-20)/treeH()));tree.x=0;tree.y=-20;}
  else{const i=BR.indexOf(b);fitHeight();tree.z=Math.min(tree.z,(tree.w-24)/(TV.cw*2));tree.x=i*(TV.cw*2+TV.gap)+TV.cw-6-tree.w/2/tree.z;}
  clampTree();techDraw();
}

/* ---------- отрисовка: только по изменению, только видимое; карточки кэшируются ---------- */
function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
function wrapName(c,text,width){
  const lines=[''];
  for(const w of text.split(' ')){const t=lines[lines.length-1],next=t?t+' '+w:w;if(c.measureText(next).width<=width||!t)lines[lines.length-1]=next;else lines.push(w);}
  return lines.slice(0,3);
}
function techSprite(n,state){
  const key=n.id+state;let s=tree.sprites.get(key);if(s)return s;
  s=document.createElement('canvas');const k=tree.lite?1:1.5;s.width=(TV.w+8)*k;s.height=(TV.h+8)*k;
  const c=s.getContext('2d'),col=TECH.branches[n.branch].color;c.scale(k,k);c.translate(4,4);
  rr(c,0,0,TV.w,TV.h,12);c.fillStyle=state==='open'?'#2b4a63':state==='lock'?'#142131':'#1d3044';c.fill();
  c.lineWidth=state==='open'||state==='ready'?3:1.5;c.strokeStyle=state==='open'?col:state==='ready'?'#eaf8ff':state==='avail'?'#7ea6c4':'#33495e';c.stroke();
  c.fillStyle=col;c.globalAlpha=state==='lock'?.35:1;rr(c,8,6,TV.w-16,4,2);c.fill();
  c.textBaseline='middle';c.font='24px system-ui';c.fillStyle='#fff';c.fillText(n.icon,8,34);
  c.font='600 12.5px system-ui';c.fillStyle=state==='lock'?'#8aa0b4':'#e8f2f8';
  wrapName(c,n.name,TV.w-48).forEach((l,i)=>c.fillText(l,42,24+i*15));
  c.font='11.5px system-ui';c.fillStyle=state==='open'?'#a5e3b0':state==='ready'?'#e9cf8b':'#9db4c6';
  c.fillText(state==='open'?'✓ открыто':`${state==='lock'?'🔒 ':''}🔬 ${n.cost}`,10,TV.h-13);
  c.textAlign='right';c.fillStyle='#7f96ab';c.fillText(n.type==='unlock'?'новое':n.type==='mod'?'особое':'бонус',TV.w-9,TV.h-13);
  tree.sprites.set(key,s);return s;
}
function edge(c,a,b){
  const x1=nodeX(a)+TV.w/2,y1=nodeY(a)+TV.h,x2=nodeX(b)+TV.w/2,y2=nodeY(b);
  c.beginPath();c.moveTo(x1,y1);
  if(tree.lite)c.lineTo(x2,y2);else{const m=(y1+y2)/2;c.bezierCurveTo(x1,m,x2,m,x2,y2);}
  c.stroke();
}
function drawTree(){
  tree.dirty=false;if(!tree.open)return;
  const t0=performance.now(),c=tctx,z=tree.z,far=z<.34;
  c.setTransform(tree.k,0,0,tree.k,0,0);c.clearRect(0,0,tree.w,tree.h);
  c.scale(z,z);c.translate(-tree.x,-tree.y);
  const x0=tree.x-TV.cw,x1=tree.x+tree.w/z+TV.cw,y0=tree.y-TV.row,y1=tree.y+tree.h/z+TV.row;
  const vis=n=>{const x=nodeX(n),y=nodeY(n);return x<x1&&x+TV.w>x0&&y<y1&&y+TV.h>y0;};
  const state={};for(const id in NODES)state[id]=nodeState(0,id);
  BR.forEach((b,i)=>{
    const x=i*(TV.cw*2+TV.gap),B=TECH.branches[b];
    c.fillStyle=B.color;c.globalAlpha=.06;c.fillRect(x-10,0,TV.cw*2+8,treeH());c.globalAlpha=1;
    c.font=`800 ${far?44:22}px system-ui`;c.textBaseline='middle';c.fillText(B.name,x+4,24);
  });
  c.lineCap='round';
  for(const id in NODES){
    const n=NODES[id];
    for(const r of n.req){
      const p=NODES[r];if(!vis(n)&&!vis(p))continue;
      const cross=p.branch!==n.branch,picked=tree.sel===id||tree.sel===r;
      if(cross&&!picked){c.globalAlpha=.18;c.setLineDash([8,8]);}else c.globalAlpha=1;
      const st=state[id];
      c.strokeStyle=picked?'#e9cf8b':st==='open'?TECH.branches[n.branch].color:st==='lock'?'#2e4256':'#cfe9fb';
      c.lineWidth=picked?5:st==='lock'?2:3.5;edge(c,p,n);c.setLineDash([]);
    }
  }
  c.globalAlpha=1;
  const q=tree.query.toLowerCase();
  for(const id in NODES){
    const n=NODES[id];if(!vis(n))continue;
    const x=nodeX(n),y=nodeY(n),st=state[id];
    c.globalAlpha=q&&!n.name.toLowerCase().includes(q)?.2:1;
    if(far){c.fillStyle=st==='open'?TECH.branches[n.branch].color:st==='ready'?'#eaf8ff':st==='avail'?'#4d7393':'#22364a';c.fillRect(x,y,TV.w,TV.h);}
    else{
      if(st==='ready'&&!tree.lite){c.fillStyle='#bfe8ff22';rr(c,x-6,y-6,TV.w+12,TV.h+12,16);c.fill();}
      c.drawImage(techSprite(n,st),x-4,y-4,TV.w+8,TV.h+8);
    }
    if(tree.sel===id){c.strokeStyle='#e9cf8b';c.lineWidth=4;rr(c,x-4,y-4,TV.w+8,TV.h+8,14);c.stroke();}
  }
  c.globalAlpha=1;
  drawMini(state);
  if(performance.now()-t0>24&&!tree.lite){tree.lite=true;tree.sprites.clear();sizeTree();techDraw();}
}
function drawMini(state){
  const k=(mini.width-8)/treeW();mctx.clearRect(0,0,mini.width,mini.height);
  for(const id in NODES){const n=NODES[id],st=state[id];mctx.fillStyle=st==='open'?TECH.branches[n.branch].color:st==='ready'?'#ffffff':st==='avail'?'#6b90ae':'#33495e';
    mctx.fillRect(4+nodeX(n)*k,4+nodeY(n)*k,Math.max(3,TV.w*k),Math.max(3,TV.h*k));}
  mctx.strokeStyle='#e9cf8b';mctx.lineWidth=1.5;mctx.strokeRect(4+tree.x*k,4+tree.y*k,tree.w/tree.z*k,tree.h/tree.z*k);
}

/* ---------- шапка и карточка ---------- */
function renderTechUi(){
  const side=G.sides[0];
  setHtml($('tsci'),`🔬 <b>${Math.floor(side.sci)}</b> <small>+${(Math.round(sciRate(0)*10)/10)}/с · ${side.tech.length}/${Object.keys(NODES).length}</small>`);
  setHtml($('tchips'),`<button data-act="tbranch" data-b="">Всё дерево</button>`+BR.map(b=>{const list=Object.values(NODES).filter(n=>n.branch===b);
    return `<button data-act="tbranch" data-b="${b}" style="border-color:${TECH.branches[b].color}">${TECH.branches[b].name} <small>${list.filter(n=>hasTech(0,n.id)).length}/${list.length}</small></button>`;}).join(''));
  $('treset').textContent=tree.armed>Date.now()?`Точно? вернётся ${Math.round((side.sciSpent||0)*TECH.refund)}`:'Сброс';
  $('treset').disabled=!side.tech.length;
  const n=NODES[tree.sel],el=$('tcard');
  if(!n){el.style.display='none';return;}
  const st=nodeState(0,n.id),need=needText(0,n);
  setHtml(el,`<div class="thead"><span class="ticon">${n.icon}</span><div><b>${n.name}</b><small style="color:${TECH.branches[n.branch].color}">${TECH.branches[n.branch].name} · ярус ${n.tier} · ${n.type==='unlock'?'разблокировка':n.type==='mod'?'модификатор':'улучшение'}</small></div><button data-act="tclose">✕</button></div>
  <ul>${effectText(n).map(t=>`<li>${t}</li>`).join('')}</ul>
  ${n.req.length||n.need?`<div class="treq">Нужно: ${n.req.map(r=>`<button data-act="tnode" data-id="${r}" class="${hasTech(0,r)?'good':'bad'}">${hasTech(0,r)?'✓':'✗'} ${NODES[r].name}</button>`).join('')}${need?`<span class="bad">✗ ${need}</span>`:''}</div>`:''}
  <button class="primary" data-act="tresearch" ${st==='ready'?'':'disabled'}>${st==='open'?'✓ Открыто':st==='lock'?'🔒 Сначала пререквизиты':st==='avail'?`Не хватает науки: ${Math.floor(side.sci)} из ${n.cost}`:`Исследовать · 🔬 ${n.cost}`}</button>`);
  el.style.display='flex';
}
ACTIONS.tech=()=>openTech();
ACTIONS.techclose=closeTech;
ACTIONS.tclose=()=>{tree.sel=null;renderTechUi();techDraw();};
ACTIONS.tbranch=ds=>focusBranch(ds.b);
ACTIONS.tnode=ds=>{tree.sel=ds.id;focusNode(ds.id);renderTechUi();techDraw();};
ACTIONS.tresearch=()=>{if(researchNode(0,tree.sel)){Snd.play('chime',.8);autosave();}renderTechUi();techDraw();};
ACTIONS.treset=()=>{
  if(tree.armed>Date.now()){tree.armed=0;const back=resetTech(0);autosave();toast(`Исследования сброшены, вернулось 🔬 ${back}`);}
  else tree.armed=Date.now()+3500;
  renderTechUi();techDraw();
};
$('tsearch').addEventListener('input',ev=>{
  tree.query=ev.target.value.trim();
  if(tree.query){const n=Object.values(NODES).find(n=>n.name.toLowerCase().includes(tree.query.toLowerCase()));if(n){tree.sel=n.id;focusNode(n.id);renderTechUi();}}
  techDraw();
});

/* ---------- касания и мышь ---------- */
const tt=new Map();let tg={moved:false,d:0};
function treeZoom(k,sx,sy){
  const r=tcv.getBoundingClientRect(),px=sx-r.left,py=sy-r.top,wx=tree.x+px/tree.z,wy=tree.y+py/tree.z;
  tree.z=Math.max(.08,Math.min(1.6,tree.z*k));tree.x=wx-px/tree.z;tree.y=wy-py/tree.z;clampTree();techDraw();
}
tcv.addEventListener('pointerdown',ev=>{try{tcv.setPointerCapture(ev.pointerId);}catch(e){}if(!tt.size)tg={moved:false,d:0};tt.set(ev.pointerId,{x:ev.clientX,y:ev.clientY,sx:ev.clientX,sy:ev.clientY});});
tcv.addEventListener('pointermove',ev=>{
  const p=tt.get(ev.pointerId);if(!p)return;
  const dx=ev.clientX-p.x,dy=ev.clientY-p.y;p.x=ev.clientX;p.y=ev.clientY;
  if(tt.size>=2){const [a,b]=[...tt.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(tg.d)treeZoom(d/tg.d,(a.x+b.x)/2,(a.y+b.y)/2);tg.d=d;tg.moved=true;return;}
  if(!tg.moved&&Math.hypot(p.x-p.sx,p.y-p.sy)<=10)return;
  tg.moved=true;tree.x-=dx/tree.z;tree.y-=dy/tree.z;clampTree();techDraw();
});
const tup=ev=>{
  if(!tt.delete(ev.pointerId))return;tg.d=0;
  if(tt.size||tg.moved||ev.type!=='pointerup')return;
  const r=tcv.getBoundingClientRect(),x=tree.x+(ev.clientX-r.left)/tree.z,y=tree.y+(ev.clientY-r.top)/tree.z;
  const n=Object.values(NODES).find(n=>x>=nodeX(n)&&x<=nodeX(n)+TV.w&&y>=nodeY(n)&&y<=nodeY(n)+TV.h);
  tree.sel=n?.id||null;renderTechUi();techDraw();
};
tcv.addEventListener('pointerup',tup);tcv.addEventListener('pointercancel',tup);
tcv.addEventListener('wheel',ev=>{ev.preventDefault();treeZoom(ev.deltaY<0?1.15:.87,ev.clientX,ev.clientY);},{passive:false});
mini.addEventListener('pointerdown',ev=>{const r=mini.getBoundingClientRect(),k=(mini.width-8)/treeW()*r.width/mini.width;
  tree.x=(ev.clientX-r.left)/k-tree.w/2/tree.z;tree.y=(ev.clientY-r.top)/k-tree.h/2/tree.z;clampTree();techDraw();});
addEventListener('resize',()=>{if(tree.open){sizeTree();clampTree();techDraw();}});

/* ---------- значок на кнопке и уведомление о новой технологии ---------- */
let techSeen=null,techNoteT=0,techT=0;
function techTick(dt){
  if(!G||(techT-=dt)>0)return;
  techT=1;
  const ready=Object.keys(NODES).filter(id=>nodeState(0,id)==='ready');
  for(const b of [$('bTech'),$('bTech2')]){setHtml(b,ico('flask')+'<b>'+Math.floor(G.sides[0].sci)+'</b>');b.classList.toggle('fresh',ready.length>0);}
  if(techSeen?.game!==G.seed+':'+G.campaign)techSeen={game:G.seed+':'+G.campaign,ids:new Set(ready)};
  const fresh=ready.filter(id=>!techSeen.ids.has(id));
  if(fresh.length&&!tree.open&&G.time>techNoteT&&!paused){
    techNoteT=G.time+45;for(const id of ready)techSeen.ids.add(id);
    toast(`Доступна новая технология: «${NODES[fresh[0]].name}»`);
  }
}
