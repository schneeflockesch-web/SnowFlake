'use strict';
/* Отряды, рамка выделения, тревоги, дипломатия, обучение, управление с ПК. */

/* ---------- кто входит в «армию» ---------- */
const fighter=u=>u.side===0&&u.role!=='truck';

/* ---------- отряды 1–2–3 ---------- */
const squadUnits=n=>G.units.filter(u=>u.side===0&&u.sq===n);
let lastSquad={n:0,t:0};
function assignSquad(n){
  if(!G||!sel.units.size){toast('Сначала выделите войска');return;}
  for(const u of G.units)if(u.side===0){if(sel.units.has(u.id))u.sq=n;else if(u.sq===n)delete u.sq;}
  toast(`Отряд ${n}: ${sel.units.size}`);Snd.play('click');autosave();refresh();
}
function pickSquad(n){
  if(!G)return;
  const list=squadUnits(n);
  if(!list.length){if(sel.units.size)assignSquad(n);else toast(`Отряд ${n} пуст: выделите войска и нажмите ${n}`);return;}
  const twice=lastSquad.n===n&&performance.now()-lastSquad.t<1500;lastSquad={n,t:performance.now()};
  sel.clear();for(const u of list)sel.units.add(u.id);
  if(twice){cam.x=list.reduce((a,u)=>a+u.x,0)/list.length;cam.y=list.reduce((a,u)=>a+u.y,0)/list.length;if(isOverview())cam.z=startZoom();clampCam();}
  Snd.play('click');refresh();
}
ACTIONS.squad=ds=>pickSquad(+ds.n);

/* перетащить кнопку отряда: на карту — приказ идти, на другую кнопку — объединить */
let sqDrag=null;
$('squads').addEventListener('pointerdown',ev=>{const b=ev.target.closest('[data-sq]');if(b&&ev.button===0)sqDrag={n:+b.dataset.sq,x:ev.clientX,y:ev.clientY};});
addEventListener('pointerup',ev=>{
  const d=sqDrag;sqDrag=null;if(!d||!G||Math.hypot(ev.clientX-d.x,ev.clientY-d.y)<24)return;
  const el=document.elementFromPoint(ev.clientX,ev.clientY),list=squadUnits(d.n);if(!list.length)return;
  const other=el?.closest?.('[data-sq]');
  if(other){const m=+other.dataset.sq;if(m!==d.n){for(const u of list)u.sq=m;delete G.squadAuto?.[d.n];delete G.squadTask?.[d.n];delete G.squadNames[d.n];if(G.squadAuto?.[m])setSquadAuto(m,true);toast(`Отряд ${d.n} влит в отряд ${m}`);}}
  else if(el===cv){sel.clear();for(const u of list)sel.units.add(u.id);orderTo(ev.clientX,ev.clientY,ev.shiftKey);}
  else return;
  autosave();refresh();
});

/* ---------- рамка ---------- */
let boxMode=false,drag=null;
ACTIONS.box=()=>{boxMode=!boxMode;if(boxMode)toast(DESK()?'Протяните мышью: выделю войска в рамке':'Проведите пальцем: выделю войска в рамке');refresh();};
function boxSelect(x0,y0,x1,y1){
  const [ax,ay]=toWorld(Math.min(x0,x1),Math.min(y0,y1)),[bx,by]=toWorld(Math.max(x0,x1),Math.max(y0,y1));
  const got=G.units.filter(u=>fighter(u)&&u.x>=ax-.4&&u.x<=bx+.4&&u.y>=ay-.4&&u.y<=by+.4);
  sel.clear();for(const u of got)sel.units.add(u.id);
  if(got.length)Snd.play('click');else toast('В рамке нет ваших войск');
  refresh();
}
function showBox(){
  const el=$('box');if(!drag){el.style.display='none';return;}
  const r=cv.getBoundingClientRect();
  el.style.display='block';el.style.left=Math.min(drag.x0,drag.x1)-r.left+'px';el.style.top=Math.min(drag.y0,drag.y1)-r.top+'px';
  el.style.width=Math.abs(drag.x1-drag.x0)+'px';el.style.height=Math.abs(drag.y1-drag.y0)+'px';
}

/* ---------- приказ (правая кнопка мыши) ---------- */
function orderTo(sx,sy,queue){
  if(!G||menuOpen())return;
  if(sel.place||sel.rally){sel.clear();refresh();return;}
  const [x,y]=toWorld(sx,sy),hit=pickAt(x,y);
  const own=hit?.kind==='unit'&&sel.units.has(hit.ref.id);
  if(!sel.units.size||own){if(typeof ctxMenu==='function')ctxMenu(sx,sy);return;}
  if(queue){queueOrder(selList(),x,y,hit);const u=selList()[0];EV.fx('hit',x,y,.5);Snd.play('click');toast(u?`Шаг ${chainList(u).length}: ${stepName(chainList(u).at(-1))}`:'');refresh();autosave();return;}
  giveOrder(x,y,hit&&hit.kind!=='unit'&&hit.kind!=='bld'?hit:null,hit?.kind==='unit'?hit:null);
  refresh();
}
function giveOrder(x,y,hit,unitHit){
  const list=G.units.filter(u=>sel.units.has(u.id));if(!list.length)return;
  const at=hit?hit.ref:unitHit?unitHit.ref:{x,y};
  const task=G.squadTask?.[list[0].sq];if(task&&list.every(u=>u.sq===list[0].sq))delete G.squadTask[list[0].sq];
  order(list,at.x,at.y);
  const b=unitHit?.kind==='bld'&&hostile(0,unitHit.ref.side)&&!unitHit.ref.ruined?unitHit.ref:null;
  if(b)for(const u of list)if(!naval(u.role)&&C.units[u.role].type!=='air')u.focus=b.id;
  for(const u of list)if(u.role==='lander'&&u.cargo?.length&&passable(x,y))u.unloadAt=true;
  if(hit&&(hit.kind==='outpost'&&hostile(0,hit.ref.owner)||hit.kind==='base'&&hit.ref.side))note(0,'plan',`Приказ: ${list.length} бойцов и машин идут на ${hit.kind==='base'?'штаб противника «'+fac(hit.ref.side).name+'»':siteTitle(hit.ref)}.`);
  EV.fx('hit',x,y,.6);Snd.play('click');
  const ally=hit&&allied(0,hit.kind==='base'?hit.ref.side:hit.ref.owner);
  toast(ally?'Это союзник: стрелять по нему нельзя':hit?.kind==='outpost'?`Идём к «${hit.ref.name}»`:'Приказ принят');
}

/* ---------- сапёры ---------- */
const selEngineers=()=>G.units.filter(u=>sel.units.has(u.id)&&u.role==='engineer');
const nearestBridge=u=>G.outposts.filter(o=>o.kind==='bridge').sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y))[0];
ACTIONS.dig=()=>{
  let n=0,why='';
  for(const u of selEngineers()){const w=canWork(u,'dig');if(!w){assignWork(u,'dig');n++;}else why=w;}
  toast(n?`Копаем окоп (${Math.round(WAR.time.dig/(chainBest(0,'sawmill','fort')||1))} с)`:why||'Выделите сапёра');if(n)autosave();refresh();
};
function sendEngineer(u,o){
  const k=o.down?'fix':'blow',w=canWork(u,k,o);
  if(w){toast(w);return;}
  assignWork(u,k,o);toast(`Сапёр идёт ${o.down?'чинить':'взрывать'} мост «${o.name}»`);autosave();
}
ACTIONS.bridge=()=>{const u=selEngineers()[0];if(u)sendEngineer(u,nearestBridge(u));refresh();};
ACTIONS.sendeng=()=>{
  const o=sel.obj?.ref;if(!o)return;
  const u=G.units.filter(u=>u.side===0&&u.role==='engineer'&&!u.job).sort((a,b)=>Math.hypot(a.x-o.x,a.y-o.y)-Math.hypot(b.x-o.x,b.y-o.y))[0];
  if(!u)toast('Нет свободного сапёра: наймите его в казармах');else sendEngineer(u,o);
  refresh();
};

for(const k of Object.keys(SABO))ACTIONS[k]=()=>{
  let n=0,why='';
  for(const u of selEngineers()){const w=canWork(u,k);if(!w){assignWork(u,k);n++;if(k!=='wire'&&k!=='mine')break;}else why=w;}
  toast(n?`${SABO[k]} (${Math.round(WAR.time[k]/(k==='wire'||k==='mine'?chainBest(0,'sawmill','fort')||1:1))} с)`:why||'Выделите сапёра');if(n)autosave();refresh();
};
/* ---------- десант: кнопка, потом нажатие по карте ---------- */
let dropMode=false;
ACTIONS.drop=()=>{const w=canDrop(0);if(w){toast(w);return;}dropMode=true;sel.clear();toast('Нажмите на карту, куда высаживать десант');refresh();};
ACTIONS.nodrop=()=>{dropMode=false;refresh();};
function dropTap(x,y){const w=canDrop(0,x,y);if(w){toast(w);return;}dropMode=false;paradrop(0,x,y);autosave();}

/* ---------- тревоги: очередь, самая свежая наверху ---------- */
let alarms=[];
function showAlarm(){
  const el=$('alert'),n=alarms.length;
  if(!n){el.style.display='none';return;}
  el.textContent=`⚠ ${alarms[n-1].text} — показать${n>1?` (ещё ${n-1})`:''}`;el.style.display='block';
}
EV.alert=(x,y,text)=>{alarms.push({x,y,text,t:9});if(alarms.length>4)alarms.shift();showAlarm();Snd.play('alert');};
function hideAlert(){alarms=[];showAlarm();}
ACTIONS.alert=()=>{
  const a=alarms.pop();if(!a)return;
  cam.x=a.x;cam.y=a.y;if(isOverview())cam.z=startZoom();clampCam();showAlarm();refresh();
};

/* ---------- предложения дипломатов ---------- */
EV.offer=()=>{
  const o=G?.offer,el=$('offer');
  if(!o||G.over){el.style.display='none';return;}
  setHtml(el,`<span><b>${fac(o.from).name}</b> предлагают ${o.kind==='trade'?`обмен: ваши ${tradeCost()} припасов на технологию`:(o.kind==='ally'?'союз против лидера':'перемирие')+' на '+pactTime()+' с'}</span><button class="primary" data-act="yes">Принять</button><button data-act="no">Отклонить</button>`);
  el.style.display='flex';
};
ACTIONS.yes=()=>{answerOffer(true);autosave();refresh();};
ACTIONS.no=()=>{answerOffer(false);refresh();};

EV.terrain=()=>{R.chunks.clear();paintOverview();};

/* ---------- звуки событий ---------- */
const loud=(x,y)=>{if(!G||!canSee(0,x,y))return 0;const d=Math.hypot(x-cam.x,y-cam.y),half=Math.max(cam.w,cam.h)/cam.z/2;
  return Math.max(0,1-Math.max(0,d-half*.5)/(half*1.2))*Math.min(1,cam.z/24);};
const fx0=EV.fx,shell0=EV.shell,territory0=EV.territory;
EV.fx=(k,x,y,r,x2,y2)=>{
  if(k==='boom')Snd.play('boom',loud(x,y));else if(k==='shot')Snd.play(r>1?'cannon':'rifle',loud(x,y)*.8);else if(k==='flame')Snd.play('flame',loud(x,y));
  fx0(k,x,y,r,x2,y2);
};
EV.shell=(x,y,x2,y2)=>{Snd.play('cannon',loud(x,y));Snd.play('shell',loud(x2,y2));shell0(x,y,x2,y2);};
EV.territory=()=>{territory0();Snd.play('chime',.8);};

/* ---------- обучение в первом бою ---------- */
const myBld=t=>G.blds.some(b=>b.side===0&&b.type===t);
const mine=()=>G.units.filter(fighter);
const has=r=>mine().some(u=>u.role===r)||G.sides[0].queue.some(q=>q.role===r);
const TUTOR=[
  ['Выделите войска: ⚔ или Q — всю армию, либо обведите рамкой',()=>sel.units.size>1,'[data-act="army"],[data-act="box"]'],
  ['Нажмите на деревню или аванпост и снимите паузу ▶: войска захватят объект',()=>G.outposts.some(o=>o.owner===0),'#bPause,#bPause2,[data-act="map"]'],
  ['Постройте «Завод снабжения»: вкладка «Постройки», затем место на своей земле',()=>myBld('plant'),'[data-tab="bld"],[data-bld="plant"]'],
  ['Постройте «Ледяные казармы»',()=>myBld('barracks'),'[data-tab="bld"],[data-bld="barracks"]'],
  ['Наймите стрелка на вкладке «Пехота»',()=>G.sides[0].queue.length>0||mine().length>5,'[data-tab="inf"],[data-unit="rifle"]'],
  ['Соберите отряд: выделите войска и нажмите 1. Потом вызывайте его этой кнопкой',()=>mine().some(u=>u.sq),'[data-sq="1"]'],
  ['Наймите сапёра: он копает окопы, взрывает и чинит мосты',()=>has('engineer'),'[data-tab="inf"],[data-unit="engineer"]'],
  ['В фазе «Оборона» выделите сапёра и нажмите «Окоп», или поставьте ДОТ на пути врага',()=>G.trenches.some(Boolean)||myBld('tmg'),'[data-act="dig"],[data-bld="tmg"]'],
  ['Когда начнётся война, отразите атаку. Красная плашка — тревога: нажмите, и камера прыгнет туда',()=>warOn()&&G.stats.kills[0]>0,''],
  ['Обучение пройдено. Врага видно только рядом с вашими войсками. Дипломатия — отдельная вкладка',()=>false,'']
];
function tutor(){
  const el=$('hint');
  let step=G.hintStep||0;
  while(step<TUTOR.length-1&&TUTOR[step][1]())step++;
  G.hintStep=step;
  const show=settings.hints&&!settings.tutorDone&&!(G.mission?.n>0)&&!sel.place&&!menuOpen();
  if(step===TUTOR.length-1&&G.time>(G.tutorEnd??=G.time+40)){settings.tutorDone=true;saveSettings();}
  el.style.display=show?'flex':'none';
  for(const e of document.querySelectorAll('.pulse'))e.classList.remove('pulse');
  if(!show)return;
  el.firstElementChild.textContent=`Обучение ${step+1}/${TUTOR.length}. ${TUTOR[step][0]}`;
  if(TUTOR[step][2])for(const e of document.querySelectorAll(TUTOR[step][2]))e.classList.add('pulse');
}
ACTIONS.tutor=()=>{settings.hints=true;settings.tutorDone=false;saveSettings();if(G&&!G.over){G.hintStep=0;closeMenu();}else toast('Обучение начнётся в следующем бою');};
ACTIONS.sound=()=>{settings.sound=settings.sound===false;saveSettings();Snd.set(settings.sound);settingsMenu();};
Snd.on=settings.sound!==false;Snd.volume=settings.volume??.6;
ACTIONS.vol=ds=>{settings.volume=+ds.v;saveSettings();Snd.volume=+ds.v;Snd.set(Snd.on);settingsMenu();};

/* ---------- клавиатура ПК ---------- */
const held=new Set();
const PAN={KeyW:[0,-1],ArrowUp:[0,-1],KeyS:[0,1],ArrowDown:[0,1],KeyA:[-1,0],ArrowLeft:[-1,0],KeyD:[1,0],ArrowRight:[1,0]};
document.addEventListener('keydown',ev=>{
  if(!G||/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName))return;
  if(tree.open){if(ev.code==='Escape'||ev.code==='KeyT')closeTech();return;}
  if(menuOpen()){if(ev.code==='Escape'&&!G.over)closeMenu();return;}
  const digit=/^Digit([1-9])$/.exec(ev.code)?.[1];
  if(PAN[ev.code]){ev.preventDefault();held.add(ev.code);}
  else if(ev.code==='Space'){ev.preventDefault();if(!ev.repeat)ACTIONS.pause();}
  else if(digit){ev.preventDefault();ev.shiftKey||ev.ctrlKey?assignSquad(+digit):pickSquad(+digit);}
  else if(ev.code==='Escape'){if(sel.units.size||sel.obj||sel.place||sel.rally)ACTIONS.desel();else pauseMenu();}
  else if(ev.key==='+'||ev.key==='='){speed=Math.min(3,speed+1);refresh();}
  else if(ev.key==='-'){speed=Math.max(1,speed-1);refresh();}
  else if(ev.code==='KeyT')openTech();
  else if(ev.code==='KeyQ')ACTIONS.army();
  else if(ev.code==='KeyM')ACTIONS.map();
  else if(ev.code==='KeyH')ACTIONS.home();
  else if(ev.code==='KeyG')ACTIONS.dig();
  else if(ev.code==='KeyX')ACTIONS.stop();
});
document.addEventListener('keyup',ev=>held.delete(ev.code));
addEventListener('blur',()=>held.clear());

/* вызывается из игрового цикла каждый кадр */
function extraFrame(dt,running){
  if(!G)return;
  if(held.size&&!menuOpen()){
    let dx=0,dy=0;for(const k of held){dx+=PAN[k][0];dy+=PAN[k][1];}
    cam.x+=dx*dt*700/cam.z;cam.y+=dy*dt*700/cam.z;clampCam();
  }
  if(alarms.length){for(const x of alarms)x.t-=dt;const n=alarms.length;alarms=alarms.filter(x=>x.t>0);if(alarms.length!==n)showAlarm();}
  let motors=0,steps=0;
  if(running&&cam.z>=18)for(const u of G.units)if((u.x!==u.px||u.y!==u.py)&&onScreen(u.x,u.y)&&canSee(0,u.x,u.y))C.units[u.role].type==='inf'?steps++:motors++;
  Snd.engine(motors);if(steps&&R.quality>0)Snd.play('step',Math.min(.6,.15+steps*.04));
  Snd.weather(G.weather.left>0&&Math.hypot(cam.x-G.weather.x,cam.y-G.weather.y)<C.weather.radius+10,running);
}
/* вызывается при обновлении верхней строки: кнопки отрядов, действия сапёров, союз */
function extraStats(actions){
  for(const b of document.querySelectorAll('[data-sq]')){
    const n=+b.dataset.sq,k=squadUnits(n).length;
    setHtml(b,`${esc((G.squadNames[n]||'').slice(0,6)||String(n))}${k?`<i>${k}</i>`:''}`);b.classList.toggle('on',!!k);b.hidden=n>C.squads.shown&&!k;
  }
  $('bBox').classList.toggle('on',boxMode);
  if(!sel.place&&!sel.rally&&!dropMode)cauldronActions(actions);
  warActions(actions);
  echelonActions(actions);devActions(actions);
  const army=G.units.filter(u=>sel.units.has(u.id)&&u.side===0&&!['truck','engineer'].includes(u.role));
  if(army.some(camoOk)&&warOn()&&!sel.place&&!sel.rally)actions.push(`<button data-act="mask" class="${army.filter(camoOk).every(u=>u.mask)?'on':''}">Маскировка</button>`);
  if(selArmy().some(u=>u.role==='engineer')&&G.wrecks?.length&&!sel.place&&!sel.rally)actions.push('<button data-act="salvage">К обломкам</button>');
  if(army.length&&warOn()&&!sel.place&&!sel.rally)actions.push(`<button data-act="reserve" class="${army.every(u=>u.reserve)?'on':''}">${army.every(u=>u.reserve)?'Убрать из резерва':'В резерв'}</button>`);
  if(dropMode)actions.push('<span>Куда высаживать?</span>','<button data-act="nodrop">Отмена</button>');
  else if(warOn()&&!sel.units.size&&!sel.place&&!sel.rally&&fields(0).length)actions.push(`<button data-act="drop">${ico('air')}Десант · ${dropCool(0)?Math.ceil(dropCool(0))+' с':SAB.drop.cost}</button>`);
  const eng=selEngineers();
  if(eng.length&&!sel.place&&!sel.rally){
    actions.push(`<button data-act="strong">${ico('dig')}Опорный пункт</button>`);
    actions.push(`<button data-act="dig">${ico('dig')}Окоп · ${engCost('dig')}</button>`);
    actions.push(`<button data-act="mine">${ico('dig')}Мина · ${engCost('mine')}</button>`,`<button data-act="wire">${ico('dig')}Проволока · ${engCost('wire')}</button>`);
    if(pontoonPlan(eng[0]))actions.push(`<button data-act="pontoon">${ico('bridge')}Понтон · ${engCost('pontoon')}</button>`);
    if(sabTarget(eng[0]))actions.push(`<button data-act="sab">${ico('dig')}Диверсия · ${engCost('sab')}</button>`);
    const o=nearestBridge(eng[0]);
    if(o&&Math.hypot(o.x-eng[0].x,o.y-eng[0].y)<18)actions.push(`<button data-act="bridge">${ico('bridge')}${o.down?'Починить мост · '+engCost('fix'):'Взорвать мост · '+engCost('blow')}</button>`);
  }
}
function extraReset(){sel.clear();hideAlert();held.clear();drag=null;showBox();boxMode=false;dropMode=false;routeMode=false;barrageMode=false;EV.offer();}

/* ---------- фазы: значок и подсказка «что сейчас можно» ---------- */
const clockLeft=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
function phaseBadge(){
  const p=phaseNo(),el=$('phase');
  setHtml(el,p<3?`${ico(p===1?'eye':'dig')} ${PHASES[p-1][0]} · <b>${clockLeft(phaseLeft())}</b>`:`${ico('army')} ${G.pace==='long'&&G.stage?C.pace.stages[G.stage-1][0]:'Война'}`);
  el.classList.toggle('war',p===3);
}
ACTIONS.phase=()=>{
  const p=phaseNo();paused=true;
  dialog(`<h2>Фаза ${p}: ${PHASES[p-1][0]}</h2><p>${PHASES[p-1][1]}</p>${p<3?`<p class="mute">До следующей фазы: ${clockLeft(phaseLeft())}</p><button data-act="skip">Перейти к следующей фазе сейчас</button>`:''}
  ${p===3&&G.pace==='long'?C.pace.stages.map(([n,d],i)=>`<p class="${G.stage===i+1?'good':'mute'}"><b>${i+1}. ${n}</b>${i<2?` · до ${clockLeft(i?PACE().stage3:PACE().stage2)} войны`:''}<br>${d}</p>`).join(''):''}
  <table>${PHASES.map((f,i)=>`<tr><td>${i+1}. ${f[0]}</td><td class="mute">${f[1]}</td></tr>`).join('')}</table><button class="primary" data-act="resume">Понятно</button>`);
};
ACTIONS.skip=()=>{skipPhase();closeMenu();paused=false;refresh();};

/* ---------- дипломатия ---------- */
function dipHtml(){
  let h='';
  for(const s of [1,2]){
    if(G.out[s])continue;
    const pact=G.pact&&!G.pact.a&&G.pact.b===s,r=Math.round(G.rel[s]);
    const k=strength(s)/Math.max(1,strength(0)),c=cmdOf(s);
    const fr=friends(s);
    h+=`<div class="col"><small><b style="color:${LIGHT[s]}">${cmdName(s)}</b> · ${temperOf(s).name}, ${moodText(c.anger[0])}<br><span class="mute">${temperOf(s).hint}</span><br>${fac(s).name} · отношения ${r>0?'+':''}${r} (${fr?'друзья':relWord(r)})<br><span class="mute">${k>1.25?'сильнее вас':k<.8?'слабее вас':'равны вам по силе'}${pact?` · договор ещё ${clockLeft(G.pact.until-G.time)}`:''}</span></small>`;
    h+=`<button data-act="parley" data-n="${s}"><span>💬 Написать<i>своими словами</i></span></button>`;
    if(!fr)h+=`<button data-act="friend" data-n="${s}" ${r>=PAR().friendAt?'':'disabled'}><span>Дружба<i>${r>=PAR().friendAt?'без стрельбы и захватов':'нужны отношения +'+PAR().friendAt}</i></span></button>`;
    else h+=`<button data-act="unfriend" data-n="${s}"><span>Разорвать дружбу<i>отношения сильно испортятся</i></span></button>`;
    const act=(a,name,hint,why,extra='')=>`<button data-act="${a}" data-n="${s}" ${extra} ${why?'disabled':''}><span>${name}<i>${why||hint}</i></span></button>`;
    h+=act('joint','Совместная операция',jointSite(s)?`удар на ${jointSite(s).name}`:'по объекту врага',jointLock(s));
    h+=act('pledge',`Гарантия · ${DIP().guard.money}`,'они не нападают 4 мин',guardLock(s));
    h+=act('demand','Потребовать дань','припасы и передышка',demandLock(s));
    h+=act('gift',`Подарок · ${DIP().gift.food} еды`,'отношения лучше',giftLock(s));
    DIP().deals.forEach(([a,n,b],i)=>{h+=act('deal',`${n} ${resName(a)} → ${dealGet(s,i)} ${resName(b)}`,'обмен обозами',dealLock(s,i),`data-i="${i}"`);});
    if(pact)h+=`<button data-act="breakpact"><span>Нарушить договор<i>отношения сильно испортятся</i></span></button>`;
    for(const [kind,name,hint] of [['truce','Перемирие',`${pactTime()} с без боёв`],['ally','Союз против лидера','вместе против третьей стороны'],['trade','Обмен','вы получаете технологию']]){
      const why=cantPropose(s,kind);
      h+=`<button data-act="propose" data-n="${s}" data-kind="${kind}" ${why?'disabled':''}><span>${name}<i>${why||hint}</i></span>${kind==='trade'?`<em>${tradeCost()}</em>`:''}</button>`;
    }
    h+='</div>';
  }
  return h||'<div class="info">Договариваться не с кем.</div>';
}
ACTIONS.propose=ds=>{propose(+ds.n,ds.kind);autosave();refresh();};
ACTIONS.friend=ds=>{const s=+ds.n;if(decide(s,'friend'))makeFriend(s);autosave();refresh();};
ACTIONS.unfriend=ds=>{endFriend(+ds.n,'вы её разорвали',true);autosave();refresh();};
ACTIONS.joint=ds=>{jointOp(+ds.n);autosave();refresh();};
ACTIONS.pledge=ds=>{guarantee(+ds.n);autosave();refresh();};
ACTIONS.demand=ds=>{demandTribute(+ds.n);autosave();refresh();};
ACTIONS.gift=ds=>{giftAid(+ds.n);autosave();refresh();};
ACTIONS.deal=ds=>{deal(+ds.n,+ds.i);autosave();refresh();};
ACTIONS.intel=()=>{if(reconReport())toast('Разведсводка получена');autosave();refresh();};
function reconHtml(){
  const why=reportLock();
  return `<div class="col"><small><b>Разведка</b></small><button data-act="intel" ${why?'disabled':''}><span>Разведсводка · ${C.recon.cost}<i>${why||'силы и замыслы противника'}</i></span></button>`
    +(G.reports||[]).slice(0,3).map(r=>`<small class="mute">${r.t/60|0}-я минута<br>${r.lines.map(esc).join('<br>')}</small>`).join('')+'</div>';
}
ACTIONS.haulnow=()=>{const b=sel.obj?.ref;if(b&&!sendCart(b,true))toast(`Все грузовики заняты (не больше ${C.haul.max})`);else{autosave();}refresh();};
function staffHtml(){
  const I=C.intel,t=G.task;let h='<div class="col"><small><b>Задачи и контрразведка</b></small>';
  if(t){h+=`<small>${taskText(t)}${t.n?` (${taskProgress(t)}/${t.n})`:''}<br><span class="mute">ещё ${Math.ceil(t.until-G.time)} с · награда ${t.money} и ${t.sci} науки</span></small>`;
    if(t.i!=null)h+='<button data-act="taskgo"><span>Показать на карте</span></button>';
    h+='<button data-act="taskskip"><span>Отказаться</span></button>';}
  else h+=`<small class="mute">${warOn()?'Новая задача скоро':'Задачи появятся с началом войны'}</small>`;
  h+=`<button data-act="ci" ${ciOn(0)||G.sides[0].money<I.cost?'disabled':''}><span>Контрразведка · ${I.cost}<i>${ciOn(0)?'работает ещё '+Math.ceil(G.ci[0]-G.time)+' с':'без саботажа и забастовок, враг виден лучше'}</i></span></button>`;
  return h+'<button data-act="stats"><span>Статистика боя</span></button></div>';
}
ACTIONS.taskgo=()=>{const o=G.task&&G.outposts[G.task.i];if(o){cam.x=o.x;cam.y=o.y;clampCam();refresh();}};
ACTIONS.taskskip=()=>{if(G.task)endTask(false,true);refresh();};
ACTIONS.ci=()=>bankDone(buyCounterIntel(0),'Контрразведка начала работу');
let statsWas=false;
ACTIONS.stats=()=>{statsWas=paused;paused=true;dialog(statsTables()+'<div class="row"><button class="primary" data-act="statsclose">Закрыть</button></div>');$('dlg').scrollTop=0;};
ACTIONS.statsclose=()=>{paused=statsWas;closeMenu();};
const selArmy=()=>G.units.filter(u=>sel.units.has(u.id)&&u.side===0);
ACTIONS.mask=()=>{
  const a=selArmy().filter(camoOk),on=!a.every(u=>u.mask);
  for(const u of a){if(on){u.mask=true;delete u.still;}else{delete u.mask;delete u.camo;}}
  toast(on?`Маскировка: замрите на ${C.intel.camoWait} с, и враг заметит только вблизи`:'Маскировка снята');autosave();refresh();
};
ACTIONS.salvage=()=>{
  const eng=selArmy().filter(u=>u.role==='engineer');let n=0;
  for(const u of eng){const w=[...(G.wrecks||[])].sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y))[n++%Math.max(1,(G.wrecks||[]).length)];if(w)order([u],w.x,w.y);}
  toast(G.wrecks?.length?'Инженеры идут к обломкам':'Обломков нет');
};
function bankHtml(){
  const B=C.bank,k=crisisNow();let h='<div class="col"><small><b>Банк и кризисы</b></small>';
  if(k){const done=G.crisis.fixed[0];
    h+=`<button data-act="cfix" ${done?'disabled':''}><span>${k.name}: ${done?'у вас решён':'решить за '+k.fix}<i>${k.hint} · ещё ${Math.ceil(G.crisis.until-G.time)} с</i></span></button>`;}
  else if(G.crisis)h+=`<small class="bad">Скоро: ${C.crisis.list[G.crisis.k].name.toLowerCase()}</small>`;
  for(const l of B.loans){const why=loanLock(0,l.id);
    h+=`<button data-act="loan" data-k="${l.id}" ${why?'disabled':''}><span>${l.name} · +${l.sum}<i>${why||`вернуть ${loanDue(0,l)} за ${l.term/60|0} мин`}</i></span></button>`;}
  loansOf(0).forEach((l,i)=>{h+=`<button data-act="repay" data-i="${i}" ${G.sides[0].money<repayCost(l)?'disabled':''}><span>Погасить за ${repayCost(l)}<i>${B.loans.find(k=>k.id===l.id).name.toLowerCase()}: долг ${Math.ceil(l.left+l.arrears)}${l.arrears>1?' · просрочка '+Math.ceil(l.arrears):''}</i></span></button>`;});
  return h+'</div>';
}
const bankDone=(why,ok)=>{toast(why?why[0].toUpperCase()+why.slice(1):ok);autosave();refresh();};
ACTIONS.loan=ds=>bankDone(takeLoan(0,ds.k),'Деньги получены. Платежи списываются сами');
ACTIONS.repay=ds=>bankDone(repayLoan(0,+ds.i),'Кредит закрыт');
ACTIONS.cfix=()=>bankDone(fixCrisis(0),'Кризис у вас снят');
ACTIONS.reserve=()=>{
  const army=G.units.filter(u=>sel.units.has(u.id)&&u.side===0&&!['truck','engineer'].includes(u.role)),on=!army.every(u=>u.reserve);
  for(const u of army){if(on)u.reserve=true;else{delete u.reserve;delete u.rh;}}
  toast(on?'Резерв: бойцы сами пойдут туда, где фронт прогибается':'Бойцы выведены из резерва');autosave();refresh();
};
ACTIONS.sord=ds=>{const why=sectorOrder(+ds.i,ds.k);toast(why?why[0].toUpperCase()+why.slice(1):{hold:'Участок держит оборону',attack:'Участок наступает',withdraw:'Участок отходит в тыл'}[ds.k]);autosave();refresh();};
ACTIONS.fsee=ds=>{const c=sectorSite(+ds.i);cam.x=c.x;cam.y=c.y;clampCam();refresh();};
function sectorBtns(site){
  if(!warOn())return '';const i=[...G.bases,...G.outposts].indexOf(site);if(i<0||sectorSide(i)!==0)return '';
  const n=sectorUnits(i).length,p=Math.round(G.press?.[i]||0);
  return `<small class="mute">Участок: бойцов ${n}, давление ${p}%</small>`+[['hold','Держать участок','стоять и не преследовать'],['attack','Наступать с участка','на ближайшего врага, урон +10%'],['withdraw','Отойти в тыл','к своему объекту за фронтом']]
    .map(([k,a,h])=>`<button data-act="sord" data-i="${i}" data-k="${k}" ${n?'':'disabled'}><span>${a}<i>${h}</i></span></button>`).join('');
}
function frontHtml(){
  const front=warOn()?frontSectors(0).sort((a,b)=>(G.press?.[b]||0)-(G.press?.[a]||0)):[];
  const res=G.units.filter(u=>u.side===0&&u.reserve).length;
  return `<div class="col"><small><b>Фронт</b><br><span class="mute">участков ${front.length} · в резерве ${res}</span></small>`
    +front.slice(0,5).map(i=>`<button data-act="fsee" data-i="${i}"><span>${sectorSite(i).name||'Ваш штаб'}<i>давление ${Math.round(G.press?.[i]||0)}% · бойцов ${sectorUnits(i).length}</i></span></button>`).join('')+'</div>';
}
function stationRows(b){
  const linked=echelonTargets(b).map(t=>t.name),job=(G.railJobs||[]).find(j=>j.from===b.id),bad=(G.broken||[]).filter(h=>h.s===0).length;
  return `<tr><td>${stationName(b)}</td><td>${linked.length?'связь: '+linked.join(', '):'путей нет'}${job?`<br>укладка ${Math.round(job.i/job.path.length*100)}%`:''}${bad?`<br><span class="mute">разрушено клеток: ${bad}</span>`:''}</td></tr>`;
}
function stationBtns(b){
  const ends=[{id:'hq',p:G.bases[0],name:'к штабу'},...stations(0).filter(o=>o!==b).slice(0,3).map(o=>({id:o.id,p:o,name:'→ '+stationName(o)}))];
  let h=ends.map(t=>{const p=railPlanFor(b,t.p);return `<button data-act="lay" data-b="${b.id}" data-to="${t.id}" ${p.why?'disabled':''}><span>Тянуть путь ${t.name}<i>${p.why||`${p.n} клеток · ${p.wood} дерева`}</i></span><em>${p.money||''}</em></button>`;}).join('');
  if((G.broken||[]).some(x=>x.s===0))h+=`<button data-act="railfix"><span>🔧 Чинить пути<i>послать свободного сапёра</i></span></button>`;
  return h;
}
const railPoint=id=>id==='hq'?G.bases[0]:G.blds.find(b=>b.id===+id);
function echelonActions(actions){
  if(!sel.units.size||sel.place||sel.rally)return;
  const army=G.units.filter(u=>sel.units.has(u.id)&&u.side===0&&canEntrain(u));if(!army.length)return;
  const st=stations(0).find(b=>army.some(u=>Math.hypot(u.x-b.x,u.y-b.y)<=C.rail.board));if(!st)return;
  for(const t of echelonTargets(st).slice(0,3))actions.push(`<button data-act="echelon" data-b="${st.id}" data-to="${t.id}">╪ Эшелоном: ${t.name}</button>`);
}
ACTIONS.lay=ds=>{const b=railPoint(ds.b),to=railPoint(ds.to);if(b&&to&&layRail(b,to))toast('Укладка путей начата. Сапёр рядом ускоряет вдвое');autosave();refresh();};
ACTIONS.railfix=()=>{const why=sendRailCrew(0);toast(why?why[0].toUpperCase()+why.slice(1):'Сапёр выехал чинить пути');autosave();refresh();};
ACTIONS.echelon=ds=>{
  const b=railPoint(ds.b),to=railPoint(ds.to);if(!b||!to)return;
  const n=echelon(G.units.filter(u=>sel.units.has(u.id)&&u.side===0),b,to);toast(n?`Эшелон отправлен: ${n}`:'Рядом со станцией нет войск');autosave();refresh();
};
function devInfo(u){
  if(!trains(u))return '';
  const gear=Object.keys(u.gear||{}).map(g=>C.dev.gear[g].name.toLowerCase()).join(', ');
  return `${RANKS[rankOf(u)]} · опыт ${u.xp||0}<br>боевой дух ${Math.round(morOf(u))} · усталость ${Math.round(u.fat||0)}%${u.spec?`<br>${C.dev.specs[u.spec].name}`:''}${gear?`<br>снаряжение: ${gear}`:''}<br>`;
}
const selTrained=()=>G.units.filter(u=>sel.units.has(u.id)&&u.side===0&&trains(u));
function devActions(actions){
  if(!sel.units.size||sel.place||sel.rally)return;const list=selTrained();if(!list.length)return;
  for(const [g,d] of Object.entries(C.dev.gear)){const n=needGear(list,g).length;if(n)actions.push(`<button data-act="equip" data-k="${g}" title="${d.hint}">${d.name} · ${n*d.cost}</button>`);}
  if(needSpec(list).length)for(const [k,d] of Object.entries(C.dev.specs))actions.push(`<button data-act="spec" data-k="${k}" title="${d.hint}">★ ${d.name}</button>`);
  actions.push(`<span>дух ${Math.round(list.reduce((a,u)=>a+morOf(u),0)/list.length)} · усталость ${Math.round(list.reduce((a,u)=>a+(u.fat||0),0)/list.length)}%</span>`);
}
function doctrineHtml(){
  return `<div class="col"><small><b>Доктрина армии</b><br><span class="mute">смена ${C.dev.docCost} припасов</span></small>`+Object.entries(C.dev.doctrines).map(([k,d])=>{
    const why=doctrineLock(0,k),on=(G.sides[0].doctrine||'none')===k;
    return `<button data-act="doct" data-k="${k}" ${why?'disabled':''} class="${on?'on':''}"><span>${on?'✓ ':''}${d.name}<i>${why&&!on?why:d.hint}</i></span></button>`;
  }).join('')+'</div>';
}
ACTIONS.equip=ds=>{const n=equip(0,selTrained(),ds.k);toast(n?`${C.dev.gear[ds.k].name}: выдано ${n}`:'Не хватает припасов');autosave();refresh();};
ACTIONS.spec=ds=>{const n=specialise(selTrained(),ds.k);toast(`${C.dev.specs[ds.k].name}: ${n}. Выбор навсегда`);autosave();refresh();};
ACTIONS.doct=ds=>{if(setDoctrine(0,ds.k))toast(`Доктрина: ${C.dev.doctrines[ds.k].name}`);autosave();refresh();};
ACTIONS.breakpact=()=>{breakPact();autosave();refresh();};

/* ---------- конвои ---------- */
function convoyHtml(){
  const list=G.units.filter(u=>u.side===0&&u.role==='truck');
  let h=`<div class="col"><small><b>Конвои</b><br><span class="mute">доставлено ${G.stats.convoys[0]} · потеряно ${G.stats.convoyLost[0]}<br>Приоритет поставок выбирается в карточке своего объекта.</span></small>`;
  if(!list.length)h+='<small class="mute">Грузовики шлют рудники, заводы и «Заводы снабжения».</small>';
  for(const u of list.slice(0,6)){
    const to=u.dest>=0?G.outposts[u.dest].name:'штаб',guards=G.units.filter(g=>g.guard===u.id).length;
    h+=`<button data-act="showu" data-id="${u.id}"><span>→ ${esc(to)}<i>груз ${u.cargo$} · прочность ${Math.round(100*u.hp/u.max)}%${guards?' · охрана '+guards:''}</i></span></button><button data-act="guard" data-id="${u.id}"><span>Дать охрану</span></button>`;
  }
  const cv=convoyConf(0),mode={auto:'поровну: фронт и штаб',front:'всё на фронт',hq:'всё в штаб'}[cv.mode];
  h+=`<button data-act="cvmode"><span>Приоритет груза<i>${mode}</i></span></button>
  <button data-act="cvguard" class="${cv.guard?'on':''}"><span>Авто-охрана<i>${cv.guard?'включена: 2 бойца к грузовику':'выключена'}</i></span></button>
  <button data-act="cvroute"><span>Маршрут<i>${cv.route<0?'напрямую':'через точку '+(cv.route+1)+' из '+cv.routes.length}</i></span></button>
  <button data-act="cvpoint"><span>Новая точка маршрута<i>${routeMode?'нажмите на дорогу на карте':'хранится до 3 точек'}</i></span></button>
  <button data-act="cvdecoy"><span>Ложный конвой<i>отвлекает засады</i></span><em>${C.winter.convoy.decoy}</em></button>
  <button data-act="cvhunt"><span>Перехват<i>догнать замеченный вражеский грузовик</i></span></button>`;
  return h+'</div>';
}
let routeMode=false;
ACTIONS.cvmode=()=>{const c=convoyConf(0);c.mode={auto:'front',front:'hq',hq:'auto'}[c.mode];autosave();refresh();};
ACTIONS.cvguard=()=>{const c=convoyConf(0);c.guard=!c.guard;autosave();refresh();};
ACTIONS.cvroute=()=>{const c=convoyConf(0);if(!c.routes.length){toast('Сначала задайте точку маршрута');return;}c.route=c.route+1>=c.routes.length?-1:c.route+1;autosave();refresh();};
ACTIONS.cvpoint=()=>{routeMode=!routeMode;if(routeMode){sel.clear();toast('Нажмите на карту: через эту точку пойдут конвои');}refresh();};
function routeTap(x,y){routeMode=false;const c=convoyConf(0),p=snapRoad(x,y);c.routes.push(p);if(c.routes.length>3)c.routes.shift();c.route=c.routes.length-1;toast(`Точка маршрута ${c.route+1} задана`);autosave();}
ACTIONS.cvdecoy=()=>{if(!decoyConvoy(0))toast('Нужны припасы и хотя бы один свой объект');else{toast('Ложный конвой вышел');autosave();}refresh();};
ACTIONS.cvhunt=()=>{const n=intercept(0,G.units.filter(u=>sel.units.has(u.id)&&fighter(u)));toast(n?`На перехват: ${n}`:'Вражеских грузовиков не видно или нет свободных бойцов');refresh();};
ACTIONS.ksee=ds=>{const c=G.cauldrons?.[ds.i];if(c){cam.x=c.x;cam.y=c.y;clampCam();refresh();}};
ACTIONS.kbreak=ds=>{const c=G.cauldrons?.[ds.i];if(c)breakout(0,c);autosave();refresh();};
ACTIONS.kair=ds=>{const c=G.cauldrons?.[ds.i],why=airBridgeLock(0);if(why)toast(why[0].toUpperCase()+why.slice(1));else if(c)airBridge(0,c);autosave();refresh();};
ACTIONS.krelief=ds=>{const c=G.cauldrons?.[ds.i];if(c)relief(0,c);autosave();refresh();};
ACTIONS.kult=ds=>{const c=G.cauldrons?.[ds.i],why=c&&ultimatumLock(0,c);if(why)toast(why[0].toUpperCase()+why.slice(1));else if(c)ultimatum(0,c);autosave();refresh();};
function cauldronActions(actions){
  const list=G.cauldrons||[];
  const own=list.findIndex(c=>c.side===0),foe=list.findIndex(c=>hostile(0,c.side)&&canSee(0,c.x,c.y));
  if(own>=0){const c=list[own];actions.push(`<button data-act="ksee" data-i="${own}">⭕ Котёл: ${c.ids.length} · ${c.t} с · ${STAGE_NAME[cauldronStage(c)]}</button>`,
    `<button data-act="kbreak" data-i="${own}">Прорыв</button>`,`<button data-act="krelief" data-i="${own}">Деблокада</button>`,`<button data-act="kair" data-i="${own}">${ico('air')}Воздушный мост · ${C.winter.pocket.bridge.money}</button>`);}
  if(foe>=0){const c=list[foe];actions.push(`<button data-act="ksee" data-i="${foe}">⭕ Враг в котле: ${c.ids.length} · ${c.t} с</button>`,`<button data-act="kult" data-i="${foe}">Предложить сдаться</button>`);}
}
let barrageMode=false;
const selArt=()=>G.units.filter(u=>sel.units.has(u.id)&&u.side===0&&hasShells(u));
ACTIONS.barr=()=>{barrageMode=!barrageMode;if(barrageMode)toast('Нажмите на карту: куда вести огневой налёт');refresh();};
function barrageTap(x,y){barrageMode=false;const n=barrage(selArt(),x,y);toast(n?`Огневой налёт: орудий ${n}. Бьют, если точка в дальности`:'Выберите артиллерию');}
ACTIONS.strong=()=>{for(const u of selEngineers())fortify(u);toast('Сапёры строят опорный пункт: окоп, проволока, мина');autosave();refresh();};
function warActions(actions){
  const art=selArt();
  if(art.length)actions.push(`<button data-act="barr" class="${barrageMode?'on':''}">Огневой налёт · снаряды ${Math.floor(art.reduce((a,u)=>a+(u.shells??C.arty.shells),0))}</button>`);
  const ev=eventNow();if(ev)actions.push(`<span>❄ ${ev.name.split(':')[0]} · ${Math.ceil(G.event.until-G.time)} с · сезон: ${season().name}</span>`);
}
const unitById=id=>G.units.find(u=>u.id===+id);
ACTIONS.showu=ds=>{const u=unitById(ds.id);if(!u)return;cam.x=u.x;cam.y=u.y;if(isOverview())cam.z=startZoom();clampCam();refresh();};
ACTIONS.guard=ds=>{
  const t=unitById(ds.id);if(!t)return;
  let list=G.units.filter(u=>sel.units.has(u.id)&&u!==t);
  if(!list.length)list=G.units.filter(u=>fighter(u)&&canBoard(u)&&u.role!=='engineer'&&!u.guard&&u.tx===null).sort((a,b)=>Math.hypot(a.x-t.x,a.y-t.y)-Math.hypot(b.x-t.x,b.y-t.y)).slice(0,3);
  const n=guardTruck(t,list);toast(n?`Охрана конвоя: ${n}`:'Нет свободных бойцов');refresh();
};

/* ---------- карточки: постройки, объекты, катера ---------- */
function branch(title,list){return `<div class="col"><small class="mute">${title}</small>${list.join('')}</div>`;}
const pct=v=>Math.round(v*100);
const gain=(l,max)=>`+${pct(upV(l,max))}% → +${pct(upV(l+1,max))}%`;
function extraDetails(){
  const o=sel.obj,r=o.ref,m=G.sides[0].money;
  if(o.kind==='bld'){
    const d=C.buildings[r.type];
    if(r.side!==0){
      const why=canClaim(0,r);
      return branch('Чужая постройка',why?[`<small class="mute">${why}</small>`]:[
        upBtn('data-act="claim"','Захватить','станет вашей и восстановится',claimCost(r),m),
        `<button data-act="raze"><span>Снести<i>освободить место</i></span><em>+${fmt(d.cost*.15)}</em></button>`]);
    }
    if(r.ruined||r.build>0)return '';
    let h=branch('Ветки улучшений',bupKeys(r).map(([k,u])=>upBtn(`data-act="bbr" data-k="${k}"`,`${u.name} · ур. ${bup(r,k)}`,gain(bup(r,k),u.max),bupCost(r,k),m)));
    if(d.tower)h+=branch('Переделать башню',['tmg','tat','tart','tfl','taa','tmor','ttank'].filter(t=>t!==r.type&&!locked(0,'bld:'+t)).map(t=>upBtn(`data-act="reprofile" data-type="${t}"`,fac(0).towers[t],C.buildings[t].name,reprofileCost(r,t),m)));
    return h;
  }
  if(o.kind==='outpost'&&r.owner===0){
    const i=G.outposts.indexOf(r),first=G.sides[0].priority===i;
    return branch('Улучшения объекта',siteKeys(r).map(([k,u])=>upBtn(`data-act="site" data-k="${k}"`,`${u.name} · ур. ${r.up?.[k]||0}`,gain(r.up?.[k]||0,u.max),siteUpCost(r,k),m)))
      +branch('Снабжение',[`<button data-act="priority" class="${first?'on':''}"><span>${first?'Приоритет поставок: здесь':'Везти припасы сюда'}<i>${r.stock>0?'запас на '+Math.ceil(r.stock)+' с':'запаса нет'}</i></span></button>`]);
  }
  if(o.kind==='unit'&&r.side===0&&r.role==='truck')return branch('Конвой',[`<button data-act="guard" data-id="${r.id}"><span>Дать охрану</span></button>`]);
  return '';
}
const after=ok=>{if(ok)autosave();refresh();};
ACTIONS.bbr=ds=>after(upgradeBldBranch(sel.obj.ref,ds.k));
ACTIONS.site=ds=>after(upgradeSite(sel.obj.ref,0,ds.k));
ACTIONS.priority=()=>{const i=G.outposts.indexOf(sel.obj.ref);G.sides[0].priority=G.sides[0].priority===i?-1:i;after(true);};
ACTIONS.claim=()=>{const ok=claimBld(0,sel.obj.ref);if(ok)toast('Постройка ваша');after(ok);};
ACTIONS.raze=()=>{if(razeBld(0,sel.obj.ref)){sel.clear();toast('Снесено');after(true);}};
ACTIONS.reprofile=ds=>after(reprofile(sel.obj.ref,ds.type));

/* ---------- десант и отряды в строке действий ---------- */
const selList=()=>G.units.filter(u=>sel.units.has(u.id));
const selLander=()=>selList().find(u=>u.role==='lander');
function embark(l,list){
  const n=boardUnits(list,l);
  toast(n?`На борт идут: ${n}. Катер должен стоять у берега`:'Не помещаются или слишком далеко (катер должен стоять у берега)');
}
ACTIONS.board=()=>{
  const l=selLander();if(!l)return;
  let list=selList().filter(canBoard);
  if(!list.length)list=G.units.filter(u=>fighter(u)&&canBoard(u)&&Math.hypot(u.x-l.x,u.y-l.y)<14);
  embark(l,list);refresh();
};
ACTIONS.unload=()=>{const l=selLander();if(l&&!unload(l))toast('Подведите катер вплотную к берегу');after(true);};
let activeSquad=0;
ACTIONS.sqadd=()=>{
  const list=selList();if(!list.length)return;
  const x=list.reduce((a,u)=>a+u.x,0)/list.length,y=list.reduce((a,u)=>a+u.y,0)/list.length;
  let n=0;for(const u of G.units)if(fighter(u)&&!u.sq&&u.role!=='engineer'&&Math.hypot(u.x-x,u.y-y)<14){u.sq=activeSquad;sel.units.add(u.id);n++;}
  toast(n?`Пополнение: ${n}`:'Рядом нет свободных бойцов');autosave();refresh();
};
ACTIONS.sqdel=()=>{for(const u of G.units)if(u.sq===activeSquad)delete u.sq;delete G.squadNames[activeSquad];delete G.squadAuto?.[activeSquad];delete G.squadTask?.[activeSquad];toast('Отряд распущен');activeSquad=0;autosave();refresh();};
ACTIONS.sqtask=ds=>{
  G.squadTask??={};const on=G.squadTask[activeSquad]!==ds.k;
  if(on){G.squadTask[activeSquad]=ds.k;for(const u of sqMembers(activeSquad)){u.hold=false;u.patrol=null;delete u.queue;delete u.task;delete u.loop;}G.sqT=0;}else delete G.squadTask[activeSquad];
  toast(on?(ds.k==='capture'?'Отряд сам захватывает объекты':'Отряд сам держит самый тяжёлый участок фронта'):'Задача снята');autosave();refresh();
};
ACTIONS.sqauto=()=>{const on=!G.squadAuto?.[activeSquad];setSquadAuto(activeSquad,on);toast(on?'Потери будут пополняться: свободные бойцы или новый набор':'Пополнение выключено');autosave();refresh();};
ACTIONS.sqname=()=>{paused=true;dialog(`<h2>Название отряда ${activeSquad}</h2><input id="sqn" maxlength="14" value="${esc(G.squadNames[activeSquad]||'')}"><button class="primary" data-act="sqsave">Сохранить</button>`);};
ACTIONS.sqsave=()=>{const v=$('sqn').value.trim();if(v)G.squadNames[activeSquad]=v;else delete G.squadNames[activeSquad];autosave();closeMenu();};
function extraActions(a){
  const list=selList(),l=list.find(u=>u.role==='lander');
  if(l){a.push(`<button data-act="board">${ico('boat')}Погрузить</button>`);if(l.cargo?.length)a.push(`<button data-act="unload">${ico('unboat')}Высадить (${l.cargo.length})</button>`);}
  const n=list.length?list[0].sq:0;
  if(n&&list.every(u=>u.sq===n)){activeSquad=n;a.push(`<span>${esc(G.squadNames[n]||'Отряд '+n)}</span>`,`<button data-act="sqadd">${ico('plus')}</button>`,`<button data-act="sqname">${ico('edit')}</button>`,`<button data-act="sqtask" data-k="capture" class="${G.squadTask?.[n]==='capture'?'on':''}">Задача: захват</button>`,`<button data-act="sqtask" data-k="defend" class="${G.squadTask?.[n]==='defend'?'on':''}">Задача: фронт</button>`,`<button data-act="sqauto" class="${G.squadAuto?.[n]?'on':''}">Пополнять${G.squadAuto?.[n]?' ✓':''}</button>`,'<button data-act="sqdel">Расформировать</button>');}
}

/* ---------- разведка ---------- */
let showSight=false;
ACTIONS.recon=()=>{showSight=!showSight;$('bRecon').classList.toggle('on',showSight);if(showSight)toast('Круги показывают, где видят ваши войска и объекты');refresh();};
ACTIONS.opendip=()=>{sel.clear();tab='dip';$('app').classList.remove('closed');refresh();};
