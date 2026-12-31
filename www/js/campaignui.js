'use strict';
/* Экраны кампании, значок задачи и метки героев на поле. */
const Camp={
  key:'snowwar.campaign',pick:{faction:'ru',difficulty:'easy'},
  get(){try{const p=JSON.parse(Save.read(this.key));return p&&p.v===1&&Array.isArray(p.heroes)&&C.factions[p.faction]?p:null;}catch(e){return null;}},
  put(p){Save.write(this.key,JSON.stringify(p));}
};
const heroRow=(h,faction)=>`<tr><td>★ <b>${h.name}</b><br><small class="mute">${C.factions[faction].units[h.role]}</small></td><td>${RANKS[rankOf(h)]} · побед ${h.xp}<br><small>${CAMP().hero.traits[h.trait].name}: ${CAMP().hero.traits[h.trait].desc}</small></td></tr>`;
function campaignMenu(){
  if(G&&!G.over)autosave();paused=true;
  const p=Camp.get(),M=CAMP().missions;
  if(!p){
    const k=Camp.pick;
    return dialog(`<h2>Кампания «Долгая зима»</h2><p class="mute">6 миссий. Ваши именные герои переходят из боя в бой и растут в званиях. Павший в победном бою герой не вернётся.</p>
    <div class="facs">${Object.entries(C.factions).map(([f,x])=>`<button data-act="campfac" data-f="${f}" class="${k.faction===f?'on':''}"><span class="flag" style="background:linear-gradient(180deg,${x.flag[0]} 50%,${x.flag[1]} 50%)"></span><b>${x.name}</b></button>`).join('')}</div>
    <div class="row">${Object.entries(C.difficulty).map(([d,x])=>`<button data-act="campdiff" data-d="${d}" class="${k.difficulty===d?'on':''}">${x.name}</button>`).join('')}</div>
    <div class="row"><button data-act="main">${ico('back')}Назад</button><button class="primary" data-act="campnew">Начать кампанию</button></div>`);
  }
  const over=p.done>=M.length;
  dialog(`<h2>Кампания «Долгая зима»</h2><p class="mute">${C.factions[p.faction].name} · ${C.difficulty[p.difficulty].name.toLowerCase()} · пройдено ${p.done} из ${M.length}</p>
  <table>${M.map((m,i)=>`<tr class="${i>p.done?'mute':''}"><td>${i<p.done?'✔':i===p.done?'▶':'🔒'}</td><td><b>${i+1}. ${m.name}</b><br><small>${i<=p.done?goalText(m.goal):'закрыто'}</small></td></tr>`).join('')}</table>
  ${over?'<p class="good">Война выиграна! Зима отступает.</p>':`<button class="primary" data-act="campbrief">Миссия ${p.done+1}: ${M[p.done].name}</button>`}
  <h3>Герои</h3><table>${p.heroes.map(h=>heroRow(h,p.faction)).join('')||'<tr><td>Никого не осталось. В бой пойдёт новобранец.</td></tr>'}</table>
  ${p.fallen.length?`<h3>Вечная память</h3><p class="mute">${p.fallen.map(f=>`${f.name} («${f.mission}»)`).join(', ')}</p>`:''}
  <div class="row"><button data-act="main">${ico('back')}Назад</button><button data-act="campreset">Начать заново</button></div>`);
}
function briefing(){
  const p=Camp.get(),m=CAMP().missions[p.done],g=G&&!G.over&&G.mission;
  dialog(`<h2>Миссия ${p.done+1}. ${m.name}</h2><p>${m.story}</p><p><b>Задача:</b> ${goalText(m.goal)}.<br><b>Карта:</b> ${TEMPLATES[m.map].name}.<br><b>До войны:</b> ${mmss(m.phases.recon+m.phases.prepare)}.</p>
  <h3>В бой идут</h3><table>${p.heroes.map(h=>heroRow(h,p.faction)).join('')||'<tr><td>Новобранец</td></tr>'}</table>
  ${g?'<p class="bad">Идущий бой будет заменён.</p>':''}
  <div class="row"><button data-act="campaign">${ico('back')}Назад</button><button class="primary" data-act="campgo">${ico('army')}В бой</button></div>`);
}
function missionOver(win){
  const p=Camp.get();
  if(p&&!G.mission.result){G.mission.result=settleMission(p,win);Camp.put(p);}
  const r=G.mission.result||{alive:[],fallen:[],promoted:null},last=win&&G.mission.n===CAMP().missions.length-1;
  dialog(`<h1>${last?'Война выиграна!':win?'Миссия выполнена':'Миссия провалена'}</h1><p style="text-align:center">${esc(G.why)}<br>«${G.mission.name}» · уничтожено врагов: ${G.stats.kills[0]}</p>
  ${win?`<p>${r.alive.length?'Вернулись: '+r.alive.map(h=>`★ ${h.name} (${RANKS[rankOf(h)]})`).join(', ')+'.':''}${r.fallen.length?`<br><span class="bad">Пали: ${r.fallen.map(h=>h.name).join(', ')}.</span>`:''}${r.promoted?`<br><span class="good">Новый герой: ${r.promoted.name}, ${CAMP().hero.traits[r.promoted.trait].name.toLowerCase()}.</span>`:''}</p>`:'<p class="mute">Герои не потеряны: миссию можно переиграть прежним составом.</p>'}
  <button class="primary" data-act="campaign">${win?'Дальше':'Повторить'}</button><button data-act="report">${ico('report')}Сводка боя</button><button data-act="main">Главное меню</button>`);
}
Object.assign(ACTIONS,{
  campaign(){campaignMenu();},
  campfac(ds){Camp.pick.faction=ds.f;campaignMenu();},
  campdiff(ds){Camp.pick.difficulty=ds.d;campaignMenu();},
  campnew(){Camp.put(newCampaign(Camp.pick.faction,Camp.pick.difficulty));campaignMenu();},
  campbrief(){briefing();},
  campgo(){const p=Camp.get();if(!p||p.done>=CAMP().missions.length)return campaignMenu();startMission(p);Camp.put(p);enterGame();autosave();toast(`Задача: ${goalText(G.mission.goal)}`);},
  campreset(){dialog(`<h2>Начать кампанию заново?</h2><p>Герои и пройденные миссии будут стёрты.</p><div class="row"><button data-act="campaign">Отмена</button><button class="primary" data-act="campwipe">Стереть</button></div>`);},
  campwipe(){Save.remove(Camp.key);campaignMenu();},
  missioninfo(){
    paused=true;
    dialog(`<h2>${G.mission.name}</h2><p><b>Задача:</b> ${goalText(G.mission.goal)}.</p><h3>Ваши герои</h3><table>${G.mission.heroes.map(h=>{const u=allOwn().find(u=>u.hero===h.id);return `<tr><td>★ ${h.name}</td><td>${u?`${Math.round(u.hp/u.max*100)}% · <button data-act="findhero" data-h="${h.id}">показать</button>`:'<span class="bad">пал в бою</span>'}</td></tr>`;}).join('')}</table><button class="primary" data-act="resume">В бой</button>`);
  },
  findhero(ds){const u=G.units.find(u=>u.hero===+ds.h);closeMenu();if(u){sel.clear();sel.units.add(u.id);cam.z=Math.max(cam.z,24);cam.x=u.x;cam.y=u.y;clampCam();}else toast('Герой сейчас в транспорте');refresh();}
});
/* значок задачи над полем */
function missionBadge(){
  const el=$('mission');
  if(!G?.mission){el.style.display='none';return;}
  const s=goalState(),g=G.mission.goal;
  el.style.display='block';
  const n=g.type==='survive'?mmss(Math.max(0,s.need-s.now)):`${s.now}/${s.need}${g.hold&&s.now>=s.need?' · держать ещё '+mmss(s.hold):''}`;
  setHtml(el,`★ ${goalText(g)}: <b>${n}</b>`);
}
setInterval(missionBadge,300);
/* звезда и имя над героем */
{
  const plain=drawUnit;
  drawUnit=function(u,alpha){
    plain(u,alpha);
    if(!u.hero||hidden(u))return;
    const x=u.px+(u.x-u.px)*alpha,y=u.py+(u.y-u.py)*alpha;
    if(!onScreen(x,y))return;
    if(cam.z<15){text('★',x,y-.5,1,'#ffd24a');return;}
    const up=(C.units[u.role].type==='inf'?1:1.6)+(u.hero%3)*.55;
    text('★ '+(heroOf(u)?.name.split(' ')[0]||''),x,y-up,.55,'#ffd24a');
  };
}
