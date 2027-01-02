'use strict';
/* Взаимодействия с юнитами: держать позицию, патруль, сопровождение, гранаты, ауры санитаров, офицеров и механиков. */
const NADE={range:6.5,cool:25,dmg:42,splash:1.6};
const inf=u=>C.units[u.role].type==='inf';
function ordersStep(u){
  if(u.task||u.queue){chainStepOrder(u);if(u.hold){u.chase=null;u.ax=u.x;u.ay=u.y;}return;}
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
  if((G.auraT=(G.auraT||0)-dt)>0)return;G.auraT=.5;chainWatch();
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
  ACTIONS.hold=()=>{const l=picked(),on=!l.every(u=>u.hold);for(const u of l){u.hold=on;if(on){u.tx=u.ty=null;u.chase=null;u.patrol=null;delete u.escort;u.ax=u.x;u.ay=u.y;}delete u.task;delete u.queue;delete u.loop;}toast(on?'Держим позицию: урон по ним −15%':'Позиция оставлена');autosave();refresh();};
  ACTIONS.umode=ds=>{sel.mode=sel.mode===ds.m?null:ds.m;if(sel.mode)toast(ds.m==='patrol'?'Нажмите, докуда патрулировать':'Нажмите на своего бойца или машину');refresh();};
  ACTIONS.qadd=ds=>{const l=picked(),u=l.find(u=>u.task||u.queue);if(!u)return;const last=chainList(u).at(-1);
    if(chainList(u).length>stepMax(0)){toast('Цепочка уже полная');return;}
    queueStep(l,{a:ds.k==='wait'?'wait':'hold',t:ds.k==='hold60'?60:0,x:last.x,y:last.y});refresh();autosave();};
  ACTIONS.qloop=()=>{const l=picked(),on=!l.some(u=>u.loop);for(const u of l)u.loop=on;toast(on?'Цепочка повторяется по кругу':'Цепочка выполнится один раз');refresh();autosave();};
  ACTIONS.qclear=()=>{for(const u of picked()){endChain(u);u.tx=u.ty=null;u.ax=u.x;u.ay=u.y;delete u.focus;}toast('Цепочка отменена');refresh();autosave();};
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
  const lead=list.find(u=>u.task||u.queue);
  if(lead)a.splice(2,0,`<span class="chainrow">Цепочка: ${chainList(lead).map((p,i)=>`${i+1}. ${stepName(p)}`).join(' → ')}${lead.loop?' ↻':''}</span>`,
    `<button data-act="qadd" data-k="hold">Потом держать</button>`,`<button data-act="qadd" data-k="hold60">Держать 60 с</button>`,
    `<button data-act="qadd" data-k="wait">Ждать пополнения</button>`,`<button data-act="qloop" class="${lead.loop?'on':''}">По кругу</button>`,`<button data-act="qclear">Отменить цепочку</button>`);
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
/* Shift: цепочка приказов. Шаги: go — идти, cap — захватить, atk — атаковать постройку, hold — держать (t секунд, 0 — до отмены),
   wait — ждать пополнения. u.task — текущий шаг, u.queue — следующие, u.loop — повторять по кругу, u.gid — общий номер цепочки */
const STEP_MAX=8, STEP_WAIT=90, STEP_STUCK=45;
const stepMax=s=>STEP_MAX+chainBest(s,'school','steps');
const STEP_ICON={go:'→',cap:'⚑',atk:'✕',hold:'■',wait:'+'};
const stepName=p=>p.a==='cap'?'захватить: '+siteTitle(G.outposts[p.oi]):p.a==='atk'?'атаковать постройку':p.a==='hold'?(p.t?`держать ${p.t} с`:'держать'):p.a==='wait'?'ждать пополнения':'идти';
const canTake=u=>C.units[u.role].type!=='air'&&!naval(u.role)&&u.role!=='truck'&&(C.units[u.role].capture??1)>0;
/* что делать в точке, по которой нажали */
function stepFor(x,y,hit){
  if(hit?.kind==='outpost'&&hit.ref.owner!==0&&!(hit.ref.owner>0&&allied(0,hit.ref.owner)))return {a:'cap',oi:G.outposts.indexOf(hit.ref),x:hit.ref.x,y:hit.ref.y};
  if(hit?.kind==='bld'&&hostile(0,hit.ref.side)&&!hit.ref.ruined)return {a:'atk',b:hit.ref.id,x:hit.ref.x,y:hit.ref.y};
  return {a:'go',x,y};
}
/* начать шаг: приказ на движение, цепочка сохраняется */
function startStep(u,p){
  const {queue,loop,gid,qn}=u;
  if(p.a!=='hold'&&p.a!=='wait')order([u],p.x+(u.ox||0),p.y+(u.oy||0));else{u.tx=u.ty=null;u.chase=null;}
  Object.assign(u,{queue,loop,gid,qn,task:{...p}});
  if(p.a==='hold'){u.hold=true;u.ax=u.x;u.ay=u.y;if(p.t)u.task.until=G.time+p.t;}
  if(p.a==='wait')u.task.until=G.time+STEP_WAIT;
  if(p.a==='atk')u.focus=p.b;
  u.task.seen=G.time;u.task.px=u.x;u.task.py=u.y;
}
function stepDone(u,p){
  if(p.a==='hold')return !!p.until&&G.time>=p.until;
  if(p.a==='wait')return G.time>=p.until||G.units.filter(o=>o.side===u.side&&o.hp>0&&o.role!=='truck'&&Math.hypot(o.x-u.x,o.y-u.y)<6).length>=(u.qn||1);
  if(p.a==='cap'&&canTake(u)){const o=G.outposts[p.oi];return !o||o.owner===u.side||o.owner>=0&&allied(u.side,o.owner);}
  if(p.a==='atk'&&C.units[u.role].dmg){const b=G.blds.find(b=>b.id===p.b);return !b||b.ruined;}
  return u.tx===null;
}
function endChain(u){delete u.task;delete u.queue;delete u.loop;u.hold=false;}
function chainStepOrder(u){
  const p=u.task;
  if(p&&!stepDone(u,p)){
    if(u.tx===null&&!u.tgRef&&!u.chase&&(p.a==='cap'||p.a==='atk')&&Math.hypot(p.x-u.x,p.y-u.y)>C.capture.radius-.8&&G.time>(p.again||0)){
      const keep={...p,again:G.time+3};startStep(u,keep);u.task.seen=p.seen;u.task.px=p.px;u.task.py=p.py;
    }
    /* отряд не может пройти: долго стоит на месте и не воюет */
    const q=u.task;
    if(q.a!=='hold'&&q.a!=='wait'){
      if(u.tgRef||Math.hypot(u.x-q.px,u.y-q.py)>1||Math.hypot(q.x-u.x,q.y-u.y)<C.capture.radius+1){q.seen=G.time;q.px=u.x;q.py=u.y;}
      else if(G.time-q.seen>STEP_STUCK){endChain(u);if(u.side===0)EV.toast('Цепочка приказов прервана: путь закрыт');}
    }
    return;
  }
  if(p){u.hold=false;delete u.focus;if(u.loop)(u.queue??=[]).push({a:p.a,x:p.x,y:p.y,oi:p.oi,b:p.b,t:p.t});}
  const next=u.queue?.shift();if(u.queue&&!u.queue.length)delete u.queue;
  if(!next){delete u.task;delete u.loop;return;}
  startStep(u,next);
}
function queueStep(units,p){
  const gid=units.find(u=>u.task&&u.gid)?.gid??(G.gidN=(G.gidN||0)+1);
  units.forEach((u,i)=>{
    u.gid=gid;u.qn=units.length;u.ox=(i%3-1)*.8;u.oy=((i/3|0)%3-1)*.8;
    const step={...p};
    if(!u.task&&!u.queue){
      /* уже идёт по обычному приказу: он становится первым шагом, чужая точка на пути — захватом */
      if(u.tx!==null){
        const gx=u.gx??u.tx,gy=u.gy??u.ty,oi=G.outposts.findIndex(o=>o.owner!==u.side&&Math.hypot(o.x-gx,o.y-gy)<C.capture.radius);
        u.task=oi>=0?{a:'cap',oi,x:G.outposts[oi].x,y:G.outposts[oi].y}:{a:'go',x:gx,y:gy};Object.assign(u.task,{seen:G.time,px:u.x,py:u.y});
      } else {startStep(u,step);return;}
    }
    if((u.queue??=[]).length<stepMax(u.side))u.queue.push(step);
  });
  if(G.sides[0]&&units.some(u=>u.side===0))(G.chainWatch??={})[gid]=1;
}
const queueOrder=(units,x,y,hit)=>queueStep(units,stepFor(x,y,hit));
/* сообщить, если весь отряд с цепочкой погиб */
function chainWatch(){
  for(const gid in G.chainWatch||{}){
    const l=G.units.filter(u=>u.gid===+gid&&u.hp>0);
    if(!l.length){EV.toast('Отряд с цепочкой приказов разбит');delete G.chainWatch[gid];}
    else if(!l.some(u=>u.task||u.queue))delete G.chainWatch[gid];
  }
}
const chainList=u=>[u.task,...(u.queue||[])].filter(Boolean);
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
    const idle=sqMembers(+n).filter(u=>u.tx===null&&!u.tgRef&&!u.chase&&!u.hold&&!u.ech&&!u.queue&&!u.task);if(!idle.length)continue;
    const t=squadTarget(+n,idle);if(!t)continue;
    const go=idle.filter(u=>Math.hypot(u.x-t.x,u.y-t.y)>(G.squadTask[n]==='capture'?4:C.squads.defendRange));
    if(go.length)order(go,t.x,t.y);
  }
}

/* ---------- штаб 10.5: задачи, контрразведка, маскировка, обломки, статистика ---------- */
const xstat=s=>((G.stats.x??=[{},{},{}])[s]);
const addStat=(s,k,v=1)=>{const x=xstat(s);x[k]=(x[k]||0)+v;};
const ciOn=s=>(G.ci?.[s]||0)>G.time;
function buyCounterIntel(s){
  const I=C.intel;if(ciOn(s))return 'контрразведка уже работает';
  if(G.sides[s].money<I.cost)return `нужно ${I.cost}`;
  G.sides[s].money-=I.cost;(G.ci??={})[s]=G.time+I.time;return '';
}
/* замаскированный боец виден только вблизи; AI всегда прячет противотанковые расчёты */
const wantsCamo=u=>u.mask||(u.side>0&&C.units[u.role].w==='at');
const camoOk=u=>C.units[u.role].type!=='air'&&C.units[u.role].cat!=='sea';
function camoSeenBy(side,o){
  const r=C.intel.camoSee*(ciOn(side)?2:1);
  return G.units.some(v=>v.side===side&&v.hp>0&&Math.hypot(v.x-o.x,v.y-o.y)<=r*(v.role==='recon'?2:1));
}
function camoStep(u){
  if(!wantsCamo(u)||!camoOk(u)){if(u.camo)delete u.camo;return;}
  if(u.tx!==null||u.shotT>G.time-C.intel.shotReveal){u.still=G.time;delete u.camo;return;}
  u.still??=G.time;if(G.time-u.still>=C.intel.camoWait)u.camo=true;
}
/* обломки техники: чужие — трофей, свои — эвакуация */
const leavesWreck=u=>C.units[u.role].type==='tank'&&u.role!=='truck'&&!u.hero;
function addWreck(u){if(leavesWreck(u))(G.wrecks??=[]).push({x:u.x,y:u.y,s:u.side,role:u.role,t:G.time,work:{}});}
function wreckWorth(w,s){return unitStats(w.s,w.role).cost*(s===w.s?C.wreck.evacCost:C.wreck.trophyShare*(chainBest(s,'repair','trophyX')||1));}
function wreckStep(dt){
  const W=C.wreck,list=G.wrecks??=[];
  const eng=G.units.filter(u=>u.role==='engineer'&&u.hp>0&&!u.job);
  for(let i=list.length-1;i>=0;i--){
    const w=list[i];
    if(G.time-w.t>W.ttl){list.splice(i,1);continue;}
    const e=eng.find(u=>Math.hypot(u.x-w.x,u.y-w.y)<=W.reach);
    if(!e){
      for(const u of eng)if(u.side>0&&u.tx===null&&Math.hypot(u.x-w.x,u.y-w.y)<=W.auto){order([u],w.x,w.y);break;}
      continue;
    }
    const s=e.side,own=s===w.s;
    if(own&&(G.sides[s].money<wreckWorth(w,s)||units_of(s).length>=economy(s).pop))continue;
    w.work[s]=(w.work[s]||0)+dt;
    if(w.work[s]<(own?W.evac:W.trophy))continue;
    if(own){
      G.sides[s].money-=wreckWorth(w,s);
      const u=spawnUnit(s,w.role,w.x,w.y);u.hp*=W.evacHp;addStat(s,'evac');
      if(!s)EV.toast(`Эвакуирован: ${C.factions[G.sides[0].faction].units[w.role]}`);
    }else{
      const got=Math.round(wreckWorth(w,s));G.sides[s].money+=got;addStat(s,'trophy');
      if(!s)EV.toast(`Трофеи: +${got} припасов`);
    }
    list.splice(i,1);EV.changed();
  }
}
/* задачи штаба (только игроку) */
const siteList=()=>G.outposts;
function makeTask(){
  const T=C.staff,h=G.bases[0],by=(a)=>a.sort((p,q)=>Math.hypot(p.o.x-h.x,p.o.y-h.y)-Math.hypot(q.o.x-h.x,q.o.y-h.y));
  const all=siteList().map((o,i)=>({o,i})).filter(a=>a.o.kind!=='bridge');
  const foe=by(all.filter(a=>a.o.owner!==0)),own=by(all.filter(a=>a.o.owner===0)).reverse();
  const opts=['kill'];if(foe.length)opts.push('take');if(own.length)opts.push('hold');if(G.stats.convoys[0]>0)opts.push('convoy');
  const pool=opts.filter(k=>k!==G.taskLast),k=pool[Math.random()*pool.length|0]||opts[0],d=T[k];
  const t={k,until:G.time+d.time,money:d.money,sci:d.sci};
  if(k==='take')t.i=foe[Math.random()*Math.min(3,foe.length)|0].i;
  if(k==='hold')t.i=own[0].i;
  if(k==='kill'){t.n=d.n;t.base=G.stats.kills[0];}
  if(k==='convoy'){t.n=d.n;t.base=G.stats.convoys[0];}
  return t;
}
function taskText(t){
  const name=t.i!=null?`«${siteList()[t.i].name}»`:'';
  return {take:`Займите ${name}`,hold:`Удержите ${name} до конца срока`,kill:`Уничтожьте ${t.n} врагов`,convoy:`Доставьте конвои: ${t.n}`}[t.k];
}
const taskProgress=t=>t.k==='kill'?G.stats.kills[0]-t.base:t.k==='convoy'?G.stats.convoys[0]-t.base:0;
function endTask(ok,quiet){
  const t=G.task;G.taskLast=t.k;G.task=null;G.taskNext=G.time+C.staff.every;
  if(ok){G.sides[0].money+=t.money;gainSci(0,t.sci);addStat(0,'tasks');EV.toast(`Задача выполнена: +${t.money} припасов, +${t.sci} науки`);}
  else if(!quiet)EV.toast('Задача штаба не выполнена');
  EV.changed(true);
}
function taskStep(){
  if(!warOn()||G.out[0])return;
  const t=G.task;
  if(!t){if(G.time>=(G.taskNext??=G.time+C.staff.first)){G.task=makeTask();EV.toast(`Штаб: ${taskText(G.task).toLowerCase()}`);EV.changed(true);}return;}
  const o=t.i!=null?siteList()[t.i]:null;
  if(t.k==='take'&&o.owner===0)return endTask(true);
  if(t.k==='hold'&&o.owner!==0)return endTask(false);
  if((t.k==='kill'||t.k==='convoy')&&taskProgress(t)>=t.n)return endTask(true);
  if(G.time>=t.until)endTask(t.k==='hold');
}
/* история для статистики: раз в 30 с, не больше двух часов */
function histStep(){
  if(G.time<(G.histT||0))return;G.histT=G.time+30;
  const h=G.hist??=[];
  h.push([G.time|0,...SIDES.map(s=>units_of(s).length),...SIDES.map(s=>G.outposts.filter(o=>o.owner===s).length)]);
  if(h.length>240)h.shift();
  for(const s of SIDES){const x=xstat(s);x.peak=Math.max(x.peak||0,units_of(s).length);}
}
function staffStep(dt){wreckStep(dt);taskStep();histStep();for(const u of G.units)camoStep(u);}
function chartSvg(title,off){
  const h=G.hist||[];if(h.length<2)return '';
  const max=Math.max(1,...h.flatMap(r=>SIDES.map(s=>r[off+s]))),W=600,H=120;
  const line=s=>`<polyline fill="none" stroke="${LIGHT[s]}" stroke-width="2.5" points="${h.map((r,i)=>`${(i/(h.length-1)*W).toFixed(1)},${(H-r[off+s]/max*(H-6)-3).toFixed(1)}`).join(' ')}"/>`;
  return `<h3>${title} (макс. ${max})</h3><svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;background:#0003;border-radius:8px">${SIDES.map(line).join('')}</svg>`;
}
function statsTables(){
  const rows=[['Заработано припасов','earned'],['Самая большая армия','peak'],['Трофеев собрано','trophy'],['Техники эвакуировано','evac'],['Кредитов взято','loans'],['Кризисов решено','crises'],['Задач штаба','tasks']];
  return `<h3>Подробная статистика</h3><table><tr><td></td>${SIDES.map(s=>`<td style="color:${LIGHT[s]}">${s?fac(s).name:'Вы'}</td>`).join('')}</tr>${rows.map(([n,k])=>`<tr><td>${n}</td>${SIDES.map(s=>`<td>${k==='tasks'&&s?'—':fmt(Math.round(xstat(s)[k]||0))}</td>`).join('')}</tr>`).join('')}</table>${chartSvg('Численность армий',1)}${chartSvg('Объекты под контролем',4)}`;
}
