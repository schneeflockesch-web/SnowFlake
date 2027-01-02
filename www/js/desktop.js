/* Компьютерный режим: мышь и клавиатура. Телефонное управление не меняется. */
const DESK=()=>matchMedia('(pointer:fine)').matches&&innerWidth>=800;
let mouseAt=null,hoverT=0,midPan=null;
function applyDesk(){document.body.classList.toggle('desk',DESK());requestAnimationFrame(resize);}
addEventListener('resize',()=>document.body.classList.toggle('desk',DESK()));
/* Shift — добавить или убрать из выделения */
function shiftPick(sx,sy){
  const [x,y]=toWorld(sx,sy),h=pickAt(x,y);
  if(h?.kind!=='unit'||!fighter(h.ref))return;
  sel.obj=null;sel.units.has(h.ref.id)?sel.units.delete(h.ref.id):sel.units.add(h.ref.id);refresh();
}
/* двойной щелчок — все такие же бойцы на экране */
function selectSame(sx,sy){
  if(!G||menuOpen()||sel.place)return;
  const [x,y]=toWorld(sx,sy),h=pickAt(x,y);if(h?.kind!=='unit'||!fighter(h.ref))return;
  const r=cv.getBoundingClientRect(),[ax,ay]=toWorld(r.left,r.top),[bx,by]=toWorld(r.right,r.bottom);
  sel.clear();for(const u of G.units)if(fighter(u)&&u.role===h.ref.role&&u.x>=ax&&u.x<=bx&&u.y>=ay&&u.y<=by)sel.units.add(u.id);
  toast(`${unitName(0,h.ref.role)}: ${sel.units.size}`);refresh();
}
cv.addEventListener('dblclick',ev=>selectSame(ev.clientX,ev.clientY));
/* средняя кнопка — тащить карту */
cv.addEventListener('pointerdown',ev=>{if(ev.button===1){ev.preventDefault();midPan={x:ev.clientX,y:ev.clientY};}});
addEventListener('pointerup',ev=>{if(ev.button===1)midPan=null;});
document.addEventListener('pointermove',ev=>{
  if(ev.pointerType!=='mouse')return;
  mouseAt={x:ev.clientX,y:ev.clientY,el:ev.target,buttons:ev.buttons};hoverT=0;hideTip();
  if(midPan&&G){cam.x-=(ev.clientX-midPan.x)/cam.z;cam.y-=(ev.clientY-midPan.y)/cam.z;midPan={x:ev.clientX,y:ev.clientY};clampCam();}
});
document.addEventListener('pointerleave',()=>{mouseAt=null;hideTip();});
document.addEventListener('mouseout',ev=>{if(!ev.relatedTarget){mouseAt=null;hideTip();}});
addEventListener('blur',()=>{mouseAt=null;midPan=null;});
/* курсор, подсказка при наведении и прокрутка у края окна */
let deskLast=performance.now();
(function deskFrame(now){
  requestAnimationFrame(deskFrame);
  const dt=Math.min(.1,((now||deskLast)-deskLast)/1000);deskLast=now||deskLast;
  if(!G||!mouseAt||!DESK()||menuOpen()||tree.open)return;
  const m=mouseAt;
  if(m.el===cv&&!m.buttons){
    const [x,y]=toWorld(m.x,m.y),h=pickAt(x,y),mine=h&&(h.ref.side??h.ref.owner)===0;
    cv.style.cursor=sel.place?'copy':sel.units.size?(h&&!mine?'crosshair':'pointer'):h?'pointer':'default';
  }
  hoverT+=dt;
  if(hoverT>.45&&hoverT-dt<=.45&&!m.buttons){if(tipAt(m.el,m.x,m.y))tipT=6;}
  if(settings.edge!==false&&!m.buttons){
    const r=cv.getBoundingClientRect(),E=5;
    const dx=m.x<=r.left+E&&m.el===cv?-1:m.x>=innerWidth-E?1:0,dy=m.y>=innerHeight-E?1:m.y<=E?-1:0;
    if(dx||dy){cam.x+=dx*620*dt/cam.z;cam.y+=dy*620*dt/cam.z;clampCam();}
  }
})();
function toggleFullscreen(){
  if(document.fullscreenElement)document.exitFullscreen?.();
  else document.documentElement.requestFullscreen?.().catch(()=>toast('Браузер не разрешил полный экран. Откройте файл игры для ПК'));
}
const HIRE=['KeyE','KeyY','KeyU','KeyJ','KeyK','KeyL','KeyZ'];
function keysHelp(){
  paused=true;
  const rows=[['Левая кнопка','выбрать; протянуть — рамка'],['Правая кнопка без выделения или по своему бойцу','меню действий'],['Shift + щелчок','добавить или убрать бойца'],['Двойной щелчок','все такие же бойцы на экране'],['Правая кнопка','идти, атаковать, захватить'],['Средняя или правая + тянуть','двигать карту'],['WASD, стрелки, край окна','двигать карту'],['Колесо','приблизить и отдалить'],
    ['Tab / Shift+Tab','следующая вкладка меню'],['E Y U J K L Z','нанять или построить карточку по счёту'],['1 … 9 (Shift — записать)','отряды; дважды — показать'],['Shift + правая кнопка','добавить точку в очередь приказов'],['Тянуть кнопку отряда','на карту — идти; на другую — объединить'],['Q','вся армия'],['X / V','стоп / держать позицию'],['P / C','патруль / охранять'],['N / R','гранаты / врассыпную'],['G','окоп (сапёр)'],['M / H','вся карта / штаб'],['T','дерево технологий'],['I','доходы'],['F','полный экран'],['Пробел, + −','пауза, скорость'],['Esc','отмена, меню'],['F1 или ?','эта подсказка']];
  dialog(`<h2>Управление</h2><table>${rows.map(([k,v])=>`<tr><td><b>${k}</b></td><td>${v}</td></tr>`).join('')}</table>
  <div class="row"><button data-act="edge">Прокрутка у края: ${settings.edge===false?'выкл':'вкл'}</button><button data-act="fullscreen">Полный экран</button></div><button class="primary" data-act="keysclose">Понятно</button>`);
}
document.addEventListener('keydown',ev=>{
  if(!G||/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)||tree.open||ev.ctrlKey||ev.altKey||ev.metaKey)return;
  if(ev.code==='F1'||ev.key==='?'){ev.preventDefault();if(!menuOpen())keysHelp();return;}
  if(menuOpen())return;
  const has=sel.units.size,card=HIRE.indexOf(ev.code);
  if(ev.code==='Tab'){
    ev.preventDefault();const ids=TABS.map(t=>t[0]).filter(t=>t!=='tech'),i=ids.indexOf(tab);
    act({tab:ids[(i+(ev.shiftKey?ids.length-1:1))%ids.length]});$('app').classList.remove('closed');
  } else if(card>=0&&!ev.repeat){
    ev.preventDefault();
    const b=[...$('list').querySelectorAll('button.card')][card];if(b&&!b.disabled)act(b.dataset);
  } else if(ev.code==='KeyF')toggleFullscreen();
  else if(ev.code==='KeyI')ACTIONS.income();
  else if(has&&ev.code==='KeyV')ACTIONS.hold();
  else if(has&&ev.code==='KeyP')ACTIONS.umode({m:'patrol'});
  else if(has&&ev.code==='KeyC')ACTIONS.umode({m:'escort'});
  else if(has&&ev.code==='KeyN')ACTIONS.nade();
  else if(has&&ev.code==='KeyR')ACTIONS.spread();
});
ACTIONS.keys=()=>keysHelp();
ACTIONS.keysclose=()=>closeMenu();
ACTIONS.edge=()=>{settings.edge=settings.edge===false;saveSettings();keysHelp();};
ACTIONS.fullscreen=()=>{toggleFullscreen();};
/* номера клавиш на карточках */
new MutationObserver(()=>{
  [...$('list').querySelectorAll('button.card')].slice(0,HIRE.length).forEach((b,i)=>{if(!b.querySelector('.key'))b.insertAdjacentHTML('afterbegin',`<i class="key">${HIRE[i].slice(3)}</i>`);});
}).observe($('list'),{childList:true,subtree:true});
applyDesk();

/* ---------- интерфейс 11.0: масштаб, ширина панели, меню правой кнопки, компактные действия ---------- */
const UI_SCALES=[.8,.9,1,1.15,1.3];
function applyLayout(){
  const st=document.documentElement.style;
  st.setProperty('--ui',settings.uiScale||1);
  if(settings.side)st.setProperty('--side',Math.round(Math.max(300,Math.min(settings.side,innerWidth*.5)))+'px');else st.removeProperty('--side');
  $('app').classList.toggle('wide',(settings.side||0)>=500&&innerWidth>=1000);
  requestAnimationFrame(resize);
}
const resizer=document.createElement('div');resizer.id='resizer';resizer.title='Потяните, чтобы изменить ширину панели. Двойной щелчок — обычная';$('view').appendChild(resizer);
let sizing=false;
resizer.addEventListener('pointerdown',ev=>{ev.preventDefault();sizing=true;resizer.setPointerCapture(ev.pointerId);});
resizer.addEventListener('pointermove',ev=>{if(!sizing)return;settings.side=Math.round(Math.max(300,Math.min(640,innerWidth*.5,innerWidth-ev.clientX)));applyLayout();});
for(const e of ['pointerup','pointercancel'])resizer.addEventListener(e,()=>{if(sizing){sizing=false;saveSettings();}});
resizer.addEventListener('dblclick',()=>{delete settings.side;saveSettings();applyLayout();});
ACTIONS.uiscale=ds=>{settings.uiScale=+ds.v;saveSettings();applyLayout();settingsMenu();};
ACTIONS.fpsmeter=()=>{settings.fps=!settings.fps;saveSettings();settingsMenu();};
/* счётчик кадров */
const meter=document.createElement('div');meter.id='fps';$('view').appendChild(meter);
let fpsN=0,fpsT=performance.now();
(function fpsTick(now){
  requestAnimationFrame(fpsTick);fpsN++;
  if((now||0)-fpsT<500)return;
  meter.textContent=settings.fps?`${Math.round(fpsN*1000/(now-fpsT))} кадр/с`:'';fpsN=0;fpsT=now;
})();
/* меню по правой кнопке: повторяет кнопки выбранных войск или объекта под курсором */
const ctxBox=document.createElement('div');ctxBox.id='ctx';ctxBox.hidden=true;document.body.appendChild(ctxBox);
const hideCtx=()=>{ctxBox.hidden=true;};
function ctxMenu(sx,sy){
  const [x,y]=toWorld(sx,sy),hit=pickAt(x,y),items=[];
  let title='';
  if(!sel.units.size){
    sel.obj=hit&&hit.kind!=='unit'?hit:null;
    if(hit?.kind==='unit'&&fighter(hit.ref))sel.units.add(hit.ref.id);
    if(sel.obj){$('app').classList.remove('closed');requestAnimationFrame(resize);}
    refresh();
  }
  const from=sel.units.size?$('actions'):sel.obj?$('list'):null;
  if(from){
    title=sel.units.size?`Выбрано: ${sel.units.size}`:'Объект';
    for(const b of from.querySelectorAll('button[data-act]'))if(!['desel','more'].includes(b.dataset.act))items.push(b);
  }
  ctxBox.innerHTML=title?`<b>${title}</b>`:'';
  for(const b of items){
    const c=document.createElement('button');Object.assign(c.dataset,b.dataset);c.disabled=b.disabled;
    c.innerHTML=b.innerHTML;c.querySelectorAll('.key').forEach(k=>k.remove());ctxBox.appendChild(c);
  }
  const add=(text,fn)=>{const c=document.createElement('button');c.textContent=text;c.dataset.local='1';c.addEventListener('click',ev=>{ev.stopPropagation();hideCtx();fn();});ctxBox.appendChild(c);};
  add('Центрировать здесь',()=>{cam.x=x;cam.y=y;clampCam();});
  if(!items.length){
    add('Выбрать всю армию',()=>act({act:'army'}));
    add('Камера к штабу',()=>{cam.x=G.bases[0].x;cam.y=G.bases[0].y;clampCam();});
  }
  add('Закрыть меню',()=>{});
  ctxBox.hidden=false;
  const z=settings.uiScale||1,w=ctxBox.offsetWidth*z,h=ctxBox.offsetHeight*z;
  ctxBox.style.left=Math.max(4,Math.min(sx,innerWidth-w-4))/z+'px';
  ctxBox.style.top=Math.max(4,Math.min(sy,innerHeight-h-4))/z+'px';
}
ctxBox.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b||b.dataset.local||b.disabled)return;
  ev.stopPropagation();hideCtx();act(b.dataset);
});
document.addEventListener('pointerdown',ev=>{if(!ctxBox.hidden&&!ctxBox.contains(ev.target))hideCtx();},true);
cv.addEventListener('wheel',hideCtx,{passive:true});
document.addEventListener('keydown',ev=>{if(ev.code==='Escape'&&!ctxBox.hidden){hideCtx();ev.stopImmediatePropagation();}},true);
/* когда кнопок много, второстепенные убираются под «Ещё» */
let actionsOpen=false;
const SECONDARY='[data-act="equip"],[data-act="spec"],[data-act="sellunits"]';
function compactActions(){
  const box=$('actions');
  const extra=[...box.querySelectorAll(SECONDARY)],spans=[...box.querySelectorAll(':scope>span:not(.chainrow)')].slice(1);
  let more=box.querySelector('[data-act="more"]');
  if(box.querySelectorAll('button').length-(more?1:0)<=9||!extra.length){more?.remove();return;}
  for(const b of [...extra,...spans]){b.classList.add('extra');b.hidden=!actionsOpen;}
  if(!more){box.insertAdjacentHTML('beforeend','<button data-act="more"></button>');more=box.querySelector('[data-act="more"]');}
  const label=actionsOpen?'Свернуть ▴':`Ещё ${extra.length} ▾`;if(more.textContent!==label)more.textContent=label;
}
ACTIONS.more=()=>{actionsOpen=!actionsOpen;refresh();for(const b of $('actions').querySelectorAll('.extra'))b.hidden=!actionsOpen;compactActions();};
new MutationObserver(compactActions).observe($('actions'),{childList:true});
addEventListener('resize',applyLayout);
applyLayout();
