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
  const rows=[['Левая кнопка','выбрать; протянуть — рамка'],['Shift + щелчок','добавить или убрать бойца'],['Двойной щелчок','все такие же бойцы на экране'],['Правая кнопка','идти, атаковать, захватить'],['Средняя или правая + тянуть','двигать карту'],['WASD, стрелки, край окна','двигать карту'],['Колесо','приблизить и отдалить'],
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
