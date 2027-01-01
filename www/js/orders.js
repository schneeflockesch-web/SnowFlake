'use strict';
/* Взаимодействия с юнитами: держать позицию, патруль, сопровождение, гранаты, ауры санитаров, офицеров и механиков. */
const NADE={range:6.5,cool:25,dmg:42,splash:1.6};
const inf=u=>C.units[u.role].type==='inf';
function ordersStep(u){
  if(u.queue&&u.tx===null&&!u.tgRef&&!u.chase&&!u.ech){const q=u.queue,p=q.shift();order([u],p.x,p.y);if(q.length)u.queue=q;return;}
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

/* ---------- отряды 10.3: очередь приказов, задачи и пополнение ---------- */
/* Shift: следующая точка после текущей */
function queueOrder(units,x,y){
  units.forEach((u,i)=>{
    const p={x:x+(i%3-1)*.8,y:y+((i/3|0)%3-1)*.8};
    if(u.tx===null&&!u.queue){order([u],p.x,p.y);return;}
    if((u.queue??=[]).length<8)u.queue.push(p);
  });
}
const sqMembers=n=>G.units.filter(u=>u.side===0&&u.sq===n&&u.hp>0);
const sqCentre=l=>({x:l.reduce((a,u)=>a+u.x,0)/l.length,y:l.reduce((a,u)=>a+u.y,0)/l.length});
function setSquadAuto(n,on){
  G.squadAuto??={};
  if(!on){delete G.squadAuto[n];return null;}
  const want={};for(const u of sqMembers(n))want[u.role]=(want[u.role]||0)+1;
  return G.squadAuto[n]=want;
}
function replenish(n){
  const want=G.squadAuto[n],have={};for(const u of sqMembers(n))have[u.role]=(have[u.role]||0)+1;
  const q=G.sides[0].queue;for(const j of q)if(j.sq===n)have[j.role]=(have[j.role]||0)+1;
  for(const role in want){
    if((have[role]||0)>=want[role])continue;
    const free=G.units.find(u=>u.side===0&&u.role===role&&u.hp>0&&!u.sq&&!u.reserve&&!u.ech&&!u.guard&&!u.pocket&&u.tx===null&&!u.tgRef);
    if(free){free.sq=n;const m=sqMembers(n).filter(u=>u!==free);if(m.length){const c=sqCentre(m);order([free],c.x,c.y);}return 'join';}
    if(G.sides[0].money>=unitStats(0,role).cost+C.squads.keepMoney&&produce(0,role,-1)){q[q.length-1].sq=n;return 'train';}
  }
  return '';
}
/* задача отряда: свободные бойцы сами занимаются делом */
function squadTarget(n,list){
  const c=sqCentre(list),near=(a,b)=>Math.hypot(a.x-c.x,a.y-c.y)-Math.hypot(b.x-c.x,b.y-c.y);
  if(G.squadTask[n]==='capture')return G.outposts.filter(o=>o.kind!=='bridge'&&(o.owner<0||o.owner>0&&hostile(0,o.owner))).sort(near)[0]||null;
  const front=frontSectors(0).sort((a,b)=>(G.press?.[b]||0)-(G.press?.[a]||0)||near(sectorSite(a),sectorSite(b)));
  return front.length?sectorSite(front[0]):null;
}
function squadStep(dt){
  if((G.sqT=(G.sqT||0)-dt)>0)return;G.sqT=C.squads.tick;
  G.squadAuto??={};G.squadTask??={};
  for(const n in G.squadAuto)replenish(+n);
  for(const n in G.squadTask){
    const idle=sqMembers(+n).filter(u=>u.tx===null&&!u.tgRef&&!u.chase&&!u.hold&&!u.ech&&!u.queue);if(!idle.length)continue;
    const t=squadTarget(+n,idle);if(!t)continue;
    const go=idle.filter(u=>Math.hypot(u.x-t.x,u.y-t.y)>(G.squadTask[n]==='capture'?4:C.squads.defendRange));
    if(go.length)order(go,t.x,t.y);
  }
}
