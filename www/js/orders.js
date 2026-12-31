'use strict';
/* Взаимодействия с юнитами: держать позицию, патруль, сопровождение, гранаты, ауры санитаров, офицеров и механиков. */
const NADE={range:6.5,cool:25,dmg:42,splash:1.6};
const inf=u=>C.units[u.role].type==='inf';
function ordersStep(u){
  if(u.patrol){
    if(u.tx===null&&!u.tgRef&&!u.chase&&G.time>(u.patrol.wait||0)){
      const p=u.patrol;p.to^=1;const [x,y]=p.to?p.b:p.a,keep=p;order([u],x,y);u.patrol=keep;keep.wait=G.time+2;}
  } else if(u.escort){
    const l=G.units.find(o=>o.id===u.escort);
    if(!l){delete u.escort;return;}
    if(G.time>(u.escT||0)&&Math.hypot(l.x-u.x,l.y-u.y)>3.2){u.escT=G.time+1.2;const id=u.escort;order([u],l.x,l.y);u.escort=id;}
  } else if(u.hold){u.chase=null;u.ax=u.x;u.ay=u.y;}
}
/* дважды в секунду: кто кому помогает */
function auraStep(dt){
  if((G.auraT=(G.auraT||0)-dt)>0)return;G.auraT=.5;
  const helpers=G.units.filter(u=>u.hp>0&&C.units[u.role].aura);
  if(!helpers.length)return;
  for(const h of helpers){
    const d=C.units[h.role],r=d.radius*(d.aura==='lead'?1+chainBest(h.side,'school','lead'):1);
    let patient=null,worst=1;
    for(const u of G.units){
      if(u.side!==h.side||u===h||u.hp<=0||Math.abs(u.x-h.x)>r||Math.abs(u.y-h.y)>r||Math.hypot(u.x-h.x,u.y-h.y)>r)continue;
      if(d.aura==='lead')u.aura=G.time+.8;
      else if((d.aura==='heal'?inf(u):C.units[u.role].type==='tank')&&u.hp/u.max<worst){worst=u.hp/u.max;patient=u;}
    }
    if(patient){patient.hp=Math.min(patient.max,patient.hp+d.power*.5);h.helping=G.time+.6;h.pid=patient.id;}
  }
}
/* гранаты: каждый пехотинец бросает в ближайшего врага */
function throwNades(list){
  let n=0;
  for(const u of list){
    if(!inf(u)||(u.nadeT||0)>G.time)continue;
    let best=null,bd=NADE.range;
    for(const o of G.units)if(hostile(u.side,o.side)&&C.units[o.role].type!=='air'){const d=Math.hypot(o.x-u.x,o.y-u.y);if(d<bd){bd=d;best=o;}}
    for(const b of G.blds)if(hostile(u.side,b.side)&&!b.ruined){const d=Math.hypot(b.x-u.x,b.y-u.y);if(d<bd){bd=d;best=b;}}
    if(!best)continue;
    u.nadeT=G.time+NADE.cool;n++;
    G.shells.push({x:best.x+(Math.random()-.5),y:best.y+(Math.random()-.5),t:.7,side:u.side,st:{dmg:NADE.dmg,splash:NADE.splash,w:'art'},by:u.id});
    EV.shell?.(u.x,u.y,best.x,best.y);
  }
  return n;
}
if(typeof ACTIONS!=='undefined'){
  const picked=()=>G.units.filter(u=>sel.units.has(u.id));
  ACTIONS.hold=()=>{const l=picked(),on=!l.every(u=>u.hold);for(const u of l){u.hold=on;if(on){u.tx=u.ty=null;u.chase=null;u.patrol=null;delete u.escort;u.ax=u.x;u.ay=u.y;}}toast(on?'Держим позицию: урон по ним −15%':'Позиция оставлена');autosave();refresh();};
  ACTIONS.umode=ds=>{sel.mode=sel.mode===ds.m?null:ds.m;if(sel.mode)toast(ds.m==='patrol'?'Нажмите, докуда патрулировать':'Нажмите на своего бойца или машину');refresh();};
  ACTIONS.nade=()=>{const n=throwNades(picked());toast(n?`Гранаты: ${n}`:'Некому бросать: враг дальше 6 клеток или гранаты не готовы');refresh();};
  ACTIONS.spread=()=>{const l=picked();if(!l.length)return;const x=l.reduce((a,u)=>a+u.x,0)/l.length,y=l.reduce((a,u)=>a+u.y,0)/l.length;
    l.forEach((u,i)=>{const r=1.6+Math.sqrt(i)*1.1,a=i*2.4;order([u],x+Math.cos(a)*r,y+Math.sin(a)*r);});toast('Рассредоточиться!');refresh();};
}
/* тап по карте во время выбора цели патруля или сопровождения */
function modeTap(x,y,hit){
  const list=G.units.filter(u=>sel.units.has(u.id)),m=sel.mode;sel.mode=null;
  if(m==='patrol'){for(const u of list){const a=[u.x,u.y];order([u],x,y);u.hold=false;delete u.escort;u.patrol={a,b:[x,y],to:1};}toast('Патрулируем');}
  else{
    const l=hit?.kind==='unit'&&hit.ref.side===0?hit.ref:null;
    if(!l){toast('Сопровождать можно только своих');return;}
    let n=0;for(const u of list)if(u!==l){u.escort=l.id;u.hold=false;u.patrol=null;n++;}
    toast(`Сопровождают: ${n}`);
  }
  EV.fx('hit',x,y,.6);autosave();
}
function orderButtons(a){
  const list=G.units.filter(u=>sel.units.has(u.id));if(!list.length)return;
  const ready=list.filter(u=>inf(u)&&(u.nadeT||0)<=G.time).length;
  a.splice(2,0,
    `<button data-act="hold" class="${list.every(u=>u.hold)?'on':''}">${ico('lock')}Держать</button>`,
    `<button data-act="umode" data-m="patrol" class="${sel.mode==='patrol'?'on':''}">${ico('full')}Патруль</button>`,
    `<button data-act="umode" data-m="escort" class="${sel.mode==='escort'?'on':''}">${ico('heart')}Охранять</button>`,
    ...(list.some(inf)?[`<button data-act="nade" ${ready?'':'disabled'}>${ico('aim')}Гранаты${ready?' · '+ready:''}</button>`]:[]),
    `<button data-act="spread">${ico('box')}Врассыпную</button>`);
}

/* мирное время: кто оказался на чужой земле (границы сменились после захвата), уходит домой */
let trespassT=0;
function peaceStep(dt){
  if(warOn()||(trespassT-=dt)>0)return;trespassT=1;
  const out=[[],[],[]],foreign=(u,x,y)=>{const o=sectorOwner(x,y);return o>=0&&o!==u.side&&!allied(u.side,o);};
  for(const u of G.units)if(grounded(u)&&foreign(u,u.x,u.y)&&(u.tx==null||foreign(u,u.tx,u.ty)))out[u.side].push(u);
  out.forEach((a,s)=>{if(a.length)order(a,G.bases[s].x,G.bases[s].y);});
}
